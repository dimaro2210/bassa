import re
from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from audit.models import AuditLog
from faculty.models import Department

from .matric import DEPARTMENT_CODES, fill_department_codes, problem_with, tidy
from .models import EmailCode, Membership, StudentProfile, StudentRecord
from .roles import ELECTORAL_ADMIN

PASSWORD = "Str0ng!Pass2026"
GOOD = {"full_name": "Ada Obi", "username": "ada_writes", "password": PASSWORD, "accept_terms": True}
MEMBER = {**GOOD, "is_member": True, "matric_number": "UAT26/03/04/0001", "department": "computer-science", "level": "100L"}


class Base(TestCase):
    def setUp(self):
        cache.clear()
        for name in ("Computer Science", "Physics", "Public Health"):
            Department.objects.create(name=name)
        fill_department_codes(Department)
        self.cs = Department.objects.get(slug="computer-science")
        self.client = APIClient()

    def post(self, path, data, client=None):
        cache.clear()
        return (client or self.client).post(f"/api/auth/{path}/", data, format="json")

    def code(self):
        return re.search(r"(?m)^(\d{6})$", mail.outbox[-1].body).group(1)

    def confirm(self, email, client=None):
        EmailCode.objects.update(created_at=timezone.now() - timedelta(minutes=2))
        self.assertEqual(self.post("signup/start", {"email": email}, client).status_code, 200)
        return self.post("signup/verify", {"email": email, "code": self.code()}, client)

    def sign_up(self, email="ada@x.ng", **data):
        client = APIClient()
        self.confirm(email, client)
        username = email.split("@")[0] + "_writes"
        return client, self.post("signup/finish", {**MEMBER, "username": username, **data}, client)

    def admin(self, name="commission"):
        user = get_user_model().objects.create_user(name, f"{name}@x.ng", PASSWORD, first_name=name.title())
        user.groups.add(Group.objects.get_or_create(name=ELECTORAL_ADMIN)[0])
        client = APIClient()
        client.force_login(user)
        return client


class SignUpTests(Base):
    def test_no_account_without_a_confirmed_email(self):
        self.assertEqual(self.post("signup/finish", MEMBER).status_code, 400)
        self.post("signup/start", {"email": "ada@x.ng"})
        wrong = "111111" if self.code() != "111111" else "222222"
        self.assertEqual(self.post("signup/verify", {"email": "ada@x.ng", "code": wrong}).status_code, 400)
        self.assertEqual(self.post("signup/verify", {"email": "other@x.ng", "code": self.code()}).status_code, 400)
        self.assertEqual(self.post("signup/finish", MEMBER).status_code, 400)
        EmailCode.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.post("signup/verify", {"email": "ada@x.ng", "code": self.code()}).status_code, 400)
        self.assertEqual(get_user_model().objects.count(), 0)
        self.assertEqual(self.post("register-student", MEMBER).status_code, 404)

    def test_a_code_dies_after_five_guesses_and_works_once(self):
        self.post("signup/start", {"email": "ada@x.ng"})
        code = self.code()
        wrong = "111111" if code != "111111" else "222222"
        for _ in range(5):
            self.post("signup/verify", {"email": "ada@x.ng", "code": wrong})
        self.assertEqual(self.post("signup/verify", {"email": "ada@x.ng", "code": code}).status_code, 400)
        self.assertEqual(self.confirm("ada@x.ng").status_code, 200)
        self.assertEqual(self.post("signup/verify", {"email": "ada@x.ng", "code": self.code()}).status_code, 400)

    def test_codes_are_spaced_and_limited(self):
        self.assertEqual(self.post("signup/start", {"email": "ada@x.ng"}).status_code, 200)
        self.assertEqual(self.post("signup/start", {"email": "ada@x.ng"}).status_code, 429)
        for _ in range(4):
            self.confirm("ada@x.ng")
        EmailCode.objects.update(created_at=timezone.now() - timedelta(minutes=2))
        self.assertEqual(self.post("signup/start", {"email": "ada@x.ng"}).status_code, 429)
        self.assertEqual(len(mail.outbox), 5)

    def test_only_the_owner_of_an_address_learns_it_has_an_account(self):
        get_user_model().objects.create_user("ada", "Ada@x.ng", PASSWORD)
        known = self.post("signup/start", {"email": "ada@x.ng"})
        unknown = self.post("signup/start", {"email": "new@x.ng"})
        self.assertEqual((known.status_code, known.json()["detail"].replace("ada", "")), (unknown.status_code, unknown.json()["detail"].replace("new", "")))
        self.assertEqual(self.confirm("ada@x.ng").json(), {"account_exists": True})
        self.assertEqual(self.post("signup/finish", MEMBER).status_code, 400)
        with self.assertRaises(IntegrityError), transaction.atomic():
            get_user_model().objects.create_user("ada2", "ADA@x.ng", PASSWORD)

    def test_weak_passwords_and_missing_answers_are_refused(self):
        self.confirm("ada@x.ng")
        for bad in ({"password": "short1"}, {"password": "password123"}, {"password": "onlyletters"}, {"password": "ada@x.ng1"},
                    {"full_name": "Ada"}, {"accept_terms": False}, {"is_member": None},
                    {"username": ""}, {"username": "ab"}, {"username": "has space"}, {"username": "bassa_news"}):
            self.assertEqual(self.post("signup/finish", {**MEMBER, **bad}).status_code, 400, bad)
        self.assertEqual(get_user_model().objects.count(), 0)
        self.assertEqual(self.post("signup/finish", MEMBER).status_code, 201)

    def test_people_choose_a_username_nobody_else_has(self):
        self.assertEqual(self.client.get("/api/auth/username/?u=ada_writes").status_code, 403)
        ada, res = self.sign_up(username="@Ada_Writes")
        self.assertEqual(res.json()["handle"], "ada_writes")
        ben = APIClient()
        self.confirm("ben@x.ng", ben)
        self.assertIn("taken", ben.get("/api/auth/username/?u=ADA_writes").json()["problem"])
        self.assertIsNone(ben.get("/api/auth/username/?u=ben_writes").json()["problem"])
        self.assertEqual(self.post("signup/finish", {**MEMBER, "matric_number": "UAT26/03/04/0002"}, ben).status_code, 400)
        self.assertIsNone(ada.get("/api/auth/username/?u=ada_writes").json()["problem"])  # her own
        self.assertEqual(ada.get("/api/people/ada_writes/").json()["name"], "Ada Obi")

    def test_a_guest_has_an_account_but_no_membership(self):
        client, res = self.sign_up(is_member=False)
        me = res.json()
        self.assertEqual((res.status_code, me["membership"]["status"], me["roles"]), (201, "UNVERIFIED", []))
        self.assertNotIn("student", me)
        self.assertTrue(client.get("/api/auth/me/").json()["authenticated"])

    def test_the_reason_is_given_when_an_email_cannot_be_sent(self):
        with mock.patch("accounts.signup.send", side_effect=OSError("blocked")):
            self.assertEqual(self.post("signup/start", {"email": "ada@x.ng"}).status_code, 503)
        with self.settings(EMAIL_BACKEND="config.no_email.EmailNotSetUp"):
            self.assertEqual(self.post("signup/start", {"email": "ada@x.ng"}).status_code, 503)
        self.assertEqual(self.post("signup/start", {"email": "ada@x.ng"}).status_code, 200)


class MatricTests(Base):
    def test_shapes_years_and_departments(self):
        physics, health = Department.objects.get(slug="physics"), Department.objects.get(slug="public-health")
        self.assertEqual(tidy(" uat 26 \\03/04/ 0001 "), "UAT26/03/04/0001")
        for year in range(20, 28):
            self.assertIsNone(problem_with(f"UAT{year}/03/04/0001", self.cs))
        for matric, department in (
            ("UAT26/03/04", self.cs), ("UAT19/03/04/0001", self.cs), ("UAT99/03/04/0001", self.cs),
            ("UAT26/02/04/0001", self.cs), ("UAT26/03/07/0001", self.cs), ("UAT26/03/55/0001", self.cs),
            ("UAT26/03/04/0001", physics), ("UAT26/03/04/0001", None), ("UAT26/03/04/0001", health),
            ("UAT26/03/01/0001", health), ("CSC/2026/1", self.cs),
        ):
            self.assertIsNotNone(problem_with(matric, department), (matric, department))
        # A department we have no code for, and a code no department here has, are for a person to check.
        self.assertIsNone(problem_with("UAT26/03/09/0001", health))
        self.assertIsNone(problem_with("UAT26/03/08/0001", None))
        self.assertEqual(DEPARTMENT_CODES["environmental-health"], "10")


class MembershipTests(Base):
    def status(self, email="ada@x.ng"):
        return Membership.objects.get(user__email=email).status

    def test_the_right_shape_alone_only_waits(self):
        commission = self.admin()
        client, res = self.sign_up()
        self.assertEqual(res.json()["membership"]["status"], "PENDING_REVIEW")
        notice = commission.get("/api/auth/notices/").json()
        self.assertEqual((notice["unread"], notice["notices"][0]["in_admin"]), (1, True))
        self.assertIn("Ada Obi", notice["notices"][0]["text"])

    def test_the_official_list_with_their_own_email_verifies_at_once(self):
        StudentRecord.objects.create(matric_number="UAT26/03/04/0001", full_name="Obi Ada", email="Ada@x.ng")
        self.assertEqual(self.sign_up()[1].json()["membership"]["status"], "VERIFIED_BASSA_MEMBER")
        self.assertEqual(Membership.objects.get().method, "STUDENT_LIST")

    def test_someone_elses_number_or_only_a_name_does_not(self):
        StudentRecord.objects.create(matric_number="UAT26/03/04/0001", full_name="Obi Ada", email="real@x.ng")
        StudentRecord.objects.create(matric_number="UAT26/03/04/0002", full_name="Obi Ada")
        self.sign_up("thief@x.ng")
        self.sign_up("ada@x.ng", matric_number="UAT26/03/04/0002")
        self.assertEqual((self.status("thief@x.ng"), self.status()), ("PENDING_REVIEW", "PENDING_REVIEW"))
        commission = self.admin()
        said = {r["email"]: r["list_says"] for r in commission.get("/api/control/members/").json()["results"]}
        self.assertEqual(said, {"thief@x.ng": "OTHER_EMAIL", "ada@x.ng": "NAME_ONLY"})
        self.assertEqual(commission.post("/api/control/members/approve-listed/").json(), {"approved": 1})
        self.assertEqual((self.status("thief@x.ng"), self.status()), ("PENDING_REVIEW", "VERIFIED_BASSA_MEMBER"))

    def test_one_account_for_each_matric_number(self):
        self.sign_up()
        _, res = self.sign_up("ben@x.ng", matric_number=" uat26/03/04/0001")
        self.assertEqual((res.status_code, res.json()["step"]), (400, ["membership"]))
        self.assertFalse(get_user_model().objects.filter(email="ben@x.ng").exists())

    def test_refusing_frees_the_number_and_they_can_ask_again(self):
        commission = self.admin()
        client, _ = self.sign_up("thief@x.ng")
        url = f"/api/control/members/{Membership.objects.get(user__email='thief@x.ng').pk}/"
        self.assertEqual(commission.post(url, {"decision": "refuse"}, format="json").status_code, 400)
        res = commission.post(url, {"decision": "refuse", "reason": "Not your number"}, format="json")
        self.assertEqual(res.json()["status"], "REJECTED")
        me = client.get("/api/auth/me/").json()
        self.assertEqual((me["membership"]["reason"], "student" in me), ("Not your number", False))
        self.assertIn("Not your number", mail.outbox[-1].body)
        self.assertEqual(client.get("/api/auth/notices/").json()["unread"], 1)
        self.assertEqual(self.sign_up()[1].status_code, 201)  # the real owner
        again = self.post("membership", {"matric_number": "UAT25/03/04/0009", "department": "computer-science", "level": "200L"}, client)
        self.assertEqual(again.json()["membership"]["status"], "PENDING_REVIEW")
        self.assertEqual(self.post("membership", {"matric_number": "UAT25/03/04/0010", "department": "computer-science", "level": "200L"}, client).status_code, 400)
        self.assertTrue(AuditLog.objects.filter(action="MEMBERSHIP_DECIDED").exists())

    def test_only_reviewers_decide_and_never_about_themselves(self):
        client, _ = self.sign_up()
        pk = Membership.objects.get().pk
        self.assertEqual(client.get("/api/control/members/").status_code, 403)
        self.assertEqual(client.post(f"/api/control/members/{pk}/", {"decision": "approve"}, format="json").status_code, 403)
        ada = get_user_model().objects.get(email="ada@x.ng")
        ada.groups.add(Group.objects.get_or_create(name=ELECTORAL_ADMIN)[0])
        self.assertEqual(client.post(f"/api/control/members/{pk}/", {"decision": "approve"}, format="json").status_code, 403)
        self.assertEqual(client.post("/api/control/members/approve-listed/").json(), {"approved": 0})
        res = self.admin().post(f"/api/control/members/{pk}/", {"decision": "alumni"}, format="json")
        self.assertEqual(res.json()["status"], "ALUMNI")

    def test_a_member_cannot_move_to_a_department_that_contradicts_their_number(self):
        client, _ = self.sign_up()
        res = client.patch("/api/auth/profile/", {"department": "physics"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(StudentProfile.objects.get().department, self.cs)

    def test_phone_numbers_are_for_checked_members_only(self):
        from datetime import date

        from leadership.models import Leader, Office, Tenure

        leader = Leader.objects.create(full_name="Tari Bello", phone="08099999999")
        Tenure.objects.create(
            office=Office.objects.create(name="President", slug="president"), leader=leader,
            session_label="26/27", start_date=date(2026, 10, 1),
        )

        def sees(client):
            return "08099999999" in client.get("/api/leadership/current/").content.decode()

        guest, _ = self.sign_up("guest@x.ng", is_member=False)
        waiting, _ = self.sign_up()
        self.assertEqual((sees(APIClient()), sees(guest), sees(waiting)), (False, False, False))
        self.admin().post("/api/control/members/%s/" % Membership.objects.get(user__email="ada@x.ng").pk, {"decision": "approve"}, format="json")
        self.assertTrue(sees(waiting))
