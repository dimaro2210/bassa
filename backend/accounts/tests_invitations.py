import re
from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from mailer.models import AdminDevice

from .models import AdminInvitation, StudentProfile
from .roles import SUPER_ADMIN

PASSWORD = "Str0ng!Pass2026"


class InvitationTests(TestCase):
    def setUp(self):
        cache.clear()
        User = get_user_model()
        self.boss = User.objects.create_user("boss", "boss@x.ng", PASSWORD, first_name="Tari", last_name="Bello")
        self.boss.groups.add(Group.objects.get_or_create(name=SUPER_ADMIN)[0])
        self.ada = self.student("ada")
        self.as_boss = self.login("boss@x.ng")
        self.as_ada = self.login("ada@x.ng")

    def student(self, name, verified=True):
        user = get_user_model().objects.create_user(f"uat-{name}", f"{name}@x.ng", PASSWORD, first_name=name.title())
        StudentProfile.objects.create(user=user, matric_number=f"UAT/{name}", email_verified=verified)
        return user

    def login(self, email):
        client = APIClient()
        self.assertEqual(client.post("/api/auth/login/", {"identifier": email, "password": PASSWORD}).status_code, 200)
        return client

    def invite(self, client=None, role="CREATIVE_ADMIN", **who):
        who = who or {"user": self.ada.pk}
        return (client or self.as_boss).post("/api/control/invitations/", {"role": role, **who}, format="json")

    def code(self):
        """The newest code that was emailed."""
        for message in reversed(mail.outbox):
            if message.subject == "Your BASSA admin code":
                return re.search(r"\b\d{6}\b", message.body).group()
        self.fail("no code was sent")

    def accept(self, client, pk):
        res = client.post(f"/api/auth/invitations/{pk}/", {"accept": True}, format="json")
        self.assertEqual(res.status_code, 200, res.content)
        return client.post(f"/api/auth/invitations/{pk}/confirm/", {"code": self.code()}, format="json")

    def can_work(self, client):
        return client.get("/api/control/creative/blog/").status_code == 200

    def test_the_role_joins_the_account_they_already_have(self):
        elsewhere = self.login("ada@x.ng")
        before = get_user_model().objects.count()
        pk = self.invite().json()["id"]
        letter = next(m for m in mail.outbox if m.to == ["ada@x.ng"])
        self.assertEqual(letter.subject, "You are invited to be BASSA Creative Admin")
        self.assertNotIn("password:", letter.body.lower())
        notices = self.as_ada.get("/api/auth/notices/").json()
        self.assertEqual((notices["unread"], notices["invitations"][0]["role"]), (1, "Creative Admin"))
        self.assertFalse(self.can_work(self.as_ada))

        me = self.accept(self.as_ada, pk).json()
        self.assertEqual((me["admin_branches"], me["admin_code_needed"], me["must_change_password"]), (["creative"], False, False))
        self.assertEqual(me["student"]["matric_number"], "UAT/ADA")
        self.assertTrue(self.can_work(self.as_ada))
        self.assertEqual(self.as_ada.get("/api/control/admins/").status_code, 403)
        self.assertEqual(get_user_model().objects.count(), before)
        self.assertTrue(get_user_model().objects.get(pk=self.ada.pk).check_password(PASSWORD))
        # A phone left signed in somewhere does not become an admin phone.
        self.assertFalse(elsewhere.get("/api/auth/me/").json()["authenticated"])
        self.assertIn("Security alert: A new admin joined", [m.subject for m in mail.outbox])
        self.assertEqual(self.as_boss.get("/api/control/invitations/").json()["results"], [])

    def test_a_new_device_needs_a_code_but_the_first_one_does_not_again(self):
        self.accept(self.as_ada, self.invite().json()["id"])
        self.as_ada.post("/api/auth/logout/")
        self.as_ada.post("/api/auth/login/", {"identifier": "ada@x.ng", "password": PASSWORD})
        self.assertTrue(self.can_work(self.as_ada))

        phone = self.login("ada@x.ng")
        self.assertTrue(phone.get("/api/auth/me/").json()["admin_code_needed"])
        self.assertFalse(self.can_work(phone))
        self.assertEqual(phone.post("/api/publications/upload/", {"publisher_type": "SCHOOL", "title": "Notice", "publisher_name": "UAT"}).status_code, 400)
        self.assertEqual(phone.post("/api/publications/upload/", {"summary": "My own words"}).status_code, 201)
        self.assertEqual(phone.post("/api/auth/admin-code/", {}, format="json").status_code, 200)
        self.assertEqual(phone.post("/api/auth/admin-code/", {"code": "000000"}, format="json").status_code, 400)
        self.assertFalse(self.can_work(phone))
        self.assertFalse(phone.post("/api/auth/admin-code/", {"code": self.code()}, format="json").json()["admin_code_needed"])
        self.assertTrue(self.can_work(phone))

    def test_an_admin_who_never_had_a_code_is_not_locked_out(self):
        self.assertFalse(self.login("boss@x.ng").get("/api/auth/me/").json()["admin_code_needed"])
        self.assertEqual(self.login("boss@x.ng").get("/api/control/admins/").status_code, 200)

    def test_nobody_else_can_see_or_accept_it(self):
        pk = self.invite().json()["id"]
        self.student("ben")
        ben = self.login("ben@x.ng")
        self.assertEqual(ben.get("/api/auth/invitations/").json()["results"], [])
        for path in ("", "confirm/"):
            self.assertEqual(ben.post(f"/api/auth/invitations/{pk}/{path}", {"accept": True, "code": "123456"}, format="json").status_code, 404)
        for _ in range(6):
            res = self.as_ada.post(f"/api/auth/invitations/{pk}/confirm/", {"code": "123456"}, format="json")
            self.assertEqual(res.status_code, 400)
        self.assertFalse(self.can_work(self.as_ada))

    def test_someone_without_an_account_signs_up_first(self):
        res = self.invite(email="New@X.ng", role="ALERT_ADMIN")
        self.assertEqual((res.status_code, res.json()["has_account"]), (201, False))
        self.assertIn("Sign up", mail.outbox[-1].body)
        newcomer = self.student("new", verified=False)
        client = self.login("new@x.ng")
        # Until the address is confirmed, this could be anyone who typed it.
        self.assertEqual(client.get("/api/auth/invitations/").json()["results"], [])
        StudentProfile.objects.filter(user=newcomer).update(email_verified=True)
        pk = client.get("/api/auth/invitations/").json()["results"][0]["id"]
        self.assertEqual(self.accept(client, pk).json()["admin_branches"], ["alert"])

    def test_turned_down_cancelled_and_old_invitations_are_closed(self):
        pk = self.invite().json()["id"]
        self.assertEqual(self.as_ada.post(f"/api/auth/invitations/{pk}/", {"accept": False}, format="json").status_code, 200)
        second = self.invite().json()["id"]
        self.as_ada.post(f"/api/auth/invitations/{second}/", {"accept": True}, format="json")
        self.assertEqual(self.as_boss.delete(f"/api/control/invitations/{second}/").status_code, 204)
        third = self.invite().json()["id"]
        fourth = self.invite(role="ALERT_ADMIN").json()["id"]  # replaces the third
        AdminInvitation.objects.filter(pk=fourth).update(expires_at=timezone.now() - timedelta(minutes=1))
        for closed in (pk, second, third, fourth):
            res = self.as_ada.post(f"/api/auth/invitations/{closed}/confirm/", {"code": self.code()}, format="json")
            self.assertEqual(res.status_code, 404)
        self.assertFalse(self.can_work(self.as_ada))

    def test_only_a_super_admin_invites_and_not_to_super_admin(self):
        self.assertEqual(self.invite(self.as_ada).status_code, 403)
        self.assertEqual(self.as_ada.get("/api/control/invitations/people/?q=ada").status_code, 403)
        self.assertEqual(self.invite(role="SUPER_ADMIN").status_code, 403)
        self.assertEqual(self.invite(role="KING").status_code, 400)
        self.assertEqual(self.invite(user=self.boss.pk).status_code, 400)
        found = self.as_boss.get("/api/control/invitations/people/?q=ada").json()["results"]
        self.assertEqual([p["email"] for p in found], ["ada@x.ng"])

    def test_a_super_admin_cannot_take_over_the_account_and_removal_leaves_it(self):
        self.accept(self.as_ada, self.invite().json()["id"])
        url = f"/api/control/admins/{self.ada.pk}/"
        for body in ({"reset_password": True}, {"email": "boss2@x.ng"}):
            self.assertEqual(self.as_boss.patch(url, body, format="json").status_code, 400)
        self.assertEqual(self.as_boss.patch(url, {"branch": "ALERT_ADMIN"}, format="json").json()["branches"], ["alert"])
        self.assertEqual(self.as_boss.delete(url).status_code, 204)
        me = self.as_ada.get("/api/auth/me/").json()
        self.assertEqual((me["authenticated"], me["admin_branches"]), (True, []))
        self.assertEqual(self.as_ada.get("/api/control/alert/scams/").status_code, 403)
        self.assertFalse(AdminDevice.objects.filter(user=self.ada).exists())

    def test_a_code_that_cannot_be_sent_is_said_plainly(self):
        pk = self.invite().json()["id"]
        with mock.patch("accounts.views.send", side_effect=OSError("blocked")):
            res = self.as_ada.post(f"/api/auth/invitations/{pk}/", {"accept": True}, format="json")
        self.assertEqual(res.status_code, 503)
        self.assertEqual(len(self.as_ada.get("/api/auth/invitations/").json()["results"]), 1)
