import shutil
import tempfile
from datetime import date, timedelta
from io import BytesIO, StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from accounts.handles import association_account
from accounts.models import AccountActivity, Membership, StudentProfile
from accounts.roles import ALERT_ADMIN, CREATIVE_ADMIN, SUPER_ADMIN
from audit.models import AuditLog
from elections.models import CandidateApplication, Election, ElectoralPosition
from faculty.models import ConstitutionVersion, Department, FacultyProfile
from leadership.models import Leader, Office, Tenure
from publications.models import PublicPublication
from scams.models import SafetyReport

PASSWORD = "Str0ng!Pass2026"


class Base(TestCase):
    def setUp(self):
        cache.clear()
        self.tech = get_user_model().objects.create_superuser("tech", "tech@x.ng", PASSWORD)
        self.boss = self.admin("boss", SUPER_ADMIN)
        self.creative = self.admin("creative", CREATIVE_ADMIN)

    def admin(self, name, group):
        user = get_user_model().objects.create_user(name, f"{name}@x.ng", PASSWORD)
        user.groups.add(Group.objects.get_or_create(name=group)[0])
        return user

    def student(self, n, **profile):
        user = get_user_model().objects.create_user(f"s{n}", f"s{n}@x.ng", PASSWORD, first_name="Ada", last_name=f"Obi{n}")
        StudentProfile.objects.create(user=user, matric_number=f"UAT/{n}", **profile)
        return user

    def as_user(self, user):
        client = APIClient()
        client.force_login(user)
        return client


class SuperAdminRoleTests(Base):
    def test_a_super_admin_runs_everything_without_django_admin(self):
        client = self.as_user(self.boss)
        me = client.get("/api/auth/me/").json()
        self.assertEqual(me["admin_branches"], ["software", "creative", "alert", "electoral"])
        self.assertEqual((me["can_open_admin"], me["is_superuser"], me["roles"]), (False, False, [SUPER_ADMIN]))
        for path in ("admins/", "creative/blog/", "alert/safety-reports/", "electoral/overview/", "students/", "records/"):
            self.assertEqual(client.get(f"/api/control/{path}").status_code, 200, path)
        for user in (self.boss, self.creative):
            self.assertEqual(self.as_user(user).get("/django-admin/").status_code, 302)

    def test_only_the_technical_team_makes_a_login_and_only_for_a_super_admin(self):
        client, tech = self.as_user(self.boss), self.as_user(self.tech)
        body = {"full_name": "New Person", "email": "new@x.ng"}
        self.assertEqual(client.post("/api/control/admins/", {**body, "branch": "SUPER_ADMIN"}, format="json").status_code, 403)
        for who in (client, tech):
            self.assertEqual(who.post("/api/control/admins/", {**body, "branch": "ALERT_ADMIN"}, format="json").status_code, 400)
        self.assertEqual(
            client.patch(f"/api/control/admins/{self.creative.pk}/", {"branch": "SUPER_ADMIN"}, format="json").status_code, 403
        )
        self.assertEqual(tech.post("/api/control/admins/", {**body, "branch": "SUPER_ADMIN"}, format="json").status_code, 201)
        self.assertFalse(get_user_model().objects.get(email="new@x.ng").is_superuser)

    def test_super_admins_cannot_touch_each_other_or_the_technical_team(self):
        other = self.admin("other", SUPER_ADMIN)
        client = self.as_user(self.boss)
        for target in (other, self.tech):
            url = f"/api/control/admins/{target.pk}/"
            self.assertEqual(client.patch(url, {"reset_password": True}, format="json").status_code, 403)
            self.assertEqual(client.patch(url, {"is_active": False}, format="json").status_code, 403)
            self.assertEqual(client.delete(url).status_code, 403)
        self.assertEqual(client.delete(f"/api/control/admins/{self.boss.pk}/").status_code, 400)

    def test_a_student_password_cannot_be_reset_through_the_admin_page(self):
        student = self.student(1)
        client = self.as_user(self.boss)
        for body in ({"reset_password": True}, {"branch": "ALERT_ADMIN"}):
            self.assertEqual(client.patch(f"/api/control/admins/{student.pk}/", body, format="json").status_code, 404)

    def test_other_admins_cannot_open_super_admin_pages(self):
        for user in (self.creative, self.admin("alert", ALERT_ADMIN), self.student(1)):
            client = self.as_user(user)
            for path in ("admins/", "students/", "students/numbers/", "records/", "records/staff/", "software/audit/"):
                self.assertEqual(client.get(f"/api/control/{path}").status_code, 403, path)
        self.assertEqual(APIClient().get("/api/control/students/").status_code, 403)

    def test_opening_an_anonymous_report_is_recorded(self):
        report = SafetyReport.objects.create(
            tracking_id="ALERT-1", category="CYBER_BULLYING", description="SECRET TEXT", is_anonymous=True
        )
        client = self.as_user(self.boss)
        listed = client.get("/api/control/alert/safety-reports/")
        self.assertTrue(listed.json()["results"][0]["locked"])
        self.assertNotIn("SECRET TEXT", listed.content.decode())
        self.assertFalse(AuditLog.objects.filter(action="ANONYMOUS_REPORT_OPENED").exists())
        opened = client.post(f"/api/control/alert/safety-reports/{report.pk}/open/")
        self.assertEqual(opened.json()["description"], "SECRET TEXT")
        self.assertEqual(AuditLog.objects.get(action="ANONYMOUS_REPORT_OPENED").actor, self.boss)

        alert = self.as_user(self.admin("alert", ALERT_ADMIN))
        self.assertIn("SECRET TEXT", alert.get("/api/control/alert/safety-reports/").content.decode())

    def test_create_super_admin_command(self):
        with mock.patch("builtins.input", side_effect=["Tari Bello", "tari@x.ng"]), mock.patch(
            "accounts.management.commands.create_super_admin.getpass", side_effect=["short", PASSWORD, PASSWORD]
        ):
            call_command("create_super_admin", stdout=StringIO(), stderr=StringIO())
        user = get_user_model().objects.get(email="tari@x.ng")
        self.assertTrue(user.check_password(PASSWORD))
        self.assertFalse(user.is_staff or user.is_superuser)
        self.assertEqual(self.as_user(user).get("/api/control/admins/").status_code, 200)


class StudentNumbersTests(Base):
    def test_numbers_leave_admins_out(self):
        physics = Department.objects.create(name="Physics", short_description="p", overview="p")
        online = self.student(1, department=physics)
        old = self.student(2, email_verified=False)
        get_user_model().objects.filter(pk=old.pk).update(date_joined=timezone.now() - timedelta(days=30))
        AccountActivity.objects.create(user=old, last_seen=timezone.now() - timedelta(days=20))
        self.as_user(online).get("/api/auth/me/")  # opening the site marks them
        self.as_user(self.boss).get("/api/auth/me/")
        data = self.as_user(self.boss).get("/api/control/students/numbers/").json()
        self.assertEqual(
            [data[k] for k in ("total", "new_this_week", "online_now", "active_this_week", "email_not_verified")],
            [2, 1, 1, 1, 1],
        )
        self.assertEqual(data["departments"], [{"name": "Not set", "count": 1}, {"name": "Physics", "count": 1}])

    def test_find_open_and_suspend_a_student(self):
        student = self.student(1)
        self.student(2)
        PublicPublication.objects.create(title="Mine", publisher_name="Ada", uploaded_by=student)
        client = self.as_user(self.boss)
        found = client.get("/api/control/students/?q=ada+uat/1").json()
        self.assertEqual([(r["id"], r["post_count"], r["comment_count"]) for r in found["results"]], [(student.pk, 1, 0)])
        url = f"/api/control/students/{student.pk}/"
        self.assertEqual(client.get(url).json()["timeline"][0]["title"], "Posted photos")

        theirs = self.as_user(student)
        self.assertEqual(client.patch(url, {"is_active": False}, format="json").status_code, 200)
        self.assertFalse(theirs.get("/api/auth/me/").json()["authenticated"])
        self.assertEqual(client.get("/api/control/students/?show=suspended").json()["total"], 1)
        self.assertEqual(client.patch(url, {"is_active": True}, format="json").json()["is_active"], True)
        self.assertEqual(client.get(f"/api/control/students/{self.creative.pk}/").status_code, 404)

    def guest(self, name="Wilson"):
        user = get_user_model().objects.create_user(name.lower(), f"{name}@x.ng", PASSWORD, first_name=name, last_name="Edi")
        Membership.objects.create(user=user)
        return user

    def test_non_bassa_accounts_are_counted_and_listed(self):
        self.student(1)
        wilson = self.guest()
        association_account()
        client = self.as_user(self.boss)
        numbers = client.get("/api/control/students/numbers/").json()
        self.assertEqual([numbers[k] for k in ("total", "bassa", "non_bassa")], [2, 1, 1])
        found = client.get("/api/control/students/?show=non_bassa").json()["results"]
        self.assertEqual([(r["id"], r["kind"], r["matric_number"]) for r in found], [(wilson.pk, "Non-BASSA", "")])
        self.assertEqual(client.get("/api/control/students/?show=bassa").json()["total"], 1)
        self.assertEqual(client.get("/api/control/students/?q=wilson").json()["total"], 1)
        self.assertEqual(client.get(f"/api/control/students/{wilson.pk}/").status_code, 200)
        parts = {p["label"]: p["value"] for p in client.get("/api/control/dashboard/software/").json()["main"]["parts"]}
        self.assertEqual((parts["BASSA"], parts["Non-BASSA"]), (1, 1))

    def test_the_account_page_and_what_can_be_done_there(self):
        wilson = self.guest()
        PublicPublication.objects.create(title="Mine", publisher_name="W", publisher_type="STUDENT", uploaded_by=wilson)
        client = self.as_user(self.boss)
        url = f"/api/control/students/{wilson.pk}/"

        def act(action, **data):
            return client.post(f"{url}action/", {"action": action, **data}, format="json")

        self.assertEqual(act("flag", text="Watch this one").json()["flag"]["text"], "Watch this one")
        self.assertEqual(client.get("/api/control/students/?show=flagged").json()["results"][0]["id"], wilson.pk)
        self.assertEqual(act("note", text="Spoke on the phone").status_code, 200)
        self.assertEqual(act("warn", text="Stop posting links").json()["numbers"]["Warnings"], 1)
        act("message", text="Please add your photo")
        with mock.patch("control.views_account.send") as email:
            self.assertEqual(act("email", subject="Your post", text="Hello\n\nThere").status_code, 200)
        self.assertEqual(email.call_args.args, ("from_admin", "Wilson@x.ng"))
        with mock.patch("control.views_account.send", side_effect=OSError("down")):
            self.assertEqual(act("email", subject="Your post", text="Hello").status_code, 503)
        self.assertIsNone(act("unflag").json()["flag"])

        page = client.get(url).json()
        self.assertEqual([t["kind"] for t in page["timeline"]], ["EMAIL", "MESSAGE", "WARNING", "NOTE", "FLAG", "POST", "JOINED"])
        self.assertEqual(page["numbers"]["Posts"], 1)
        # The person is told about the warning and the message, and of nothing else.
        told = self.as_user(wilson).get("/api/auth/notices/").json()["notices"]
        self.assertEqual([(n["kind"], n["text"]) for n in told], [("MESSAGE", "BASSA: Please add your photo"), ("WARNING", "A warning from BASSA: Stop posting links")])

        for data in ({"action": "x", "text": "abc"}, {"action": "warn", "text": " "}, {"action": "warn", "text": "a" * 401}, {"action": "email", "text": "Hello"}):
            self.assertEqual(client.post(f"{url}action/", data, format="json").status_code, 400, data)
        for user in (self.creative, wilson):
            self.assertEqual(self.as_user(user).post(f"{url}action/", {"action": "note", "text": "abc"}, format="json").status_code, 403)
            self.assertEqual(self.as_user(user).get(url).status_code, 403)

    def test_delete_an_account_with_its_posts(self):
        wilson = self.guest()
        PublicPublication.objects.create(title="His", publisher_name="W", publisher_type="STUDENT", uploaded_by=wilson)
        kept = PublicPublication.objects.create(title="Official", publisher_name="BASSA", publisher_type="ASSOCIATION", uploaded_by=wilson)
        theirs = self.as_user(wilson)
        url = f"/api/control/students/{wilson.pk}/"
        for user in (self.creative, wilson):
            self.assertEqual(self.as_user(user).delete(url).status_code, 403)
        self.assertEqual(self.as_user(self.boss).delete(url).status_code, 204)
        self.assertFalse(get_user_model().objects.filter(pk=wilson.pk).exists())
        self.assertFalse(theirs.get("/api/auth/me/").json()["authenticated"])
        self.assertEqual(list(PublicPublication.objects.values_list("pk", flat=True)), [kept.pk])

    def test_some_accounts_cannot_be_deleted(self):
        client = self.as_user(self.boss)
        helper = self.guest("Helper")
        helper.groups.add(Group.objects.get(name=CREATIVE_ADMIN))
        self.assertIn("admin role", client.delete(f"/api/control/students/{helper.pk}/").json()["detail"])
        for hidden in (self.boss, self.tech, association_account()):
            self.assertEqual(client.delete(f"/api/control/students/{hidden.pk}/").status_code, 404)
        voter = self.student(1)
        election = Election.objects.create(title="E", slug="e")
        position = ElectoralPosition.objects.create(election=election, title="President")
        CandidateApplication.objects.create(position=position, applicant=voter, full_name="Ada", matric_number="UAT/1", cgpa="4.00")
        self.assertIn("election", client.delete(f"/api/control/students/{voter.pk}/").json()["detail"])
        self.assertTrue(get_user_model().objects.filter(pk=voter.pk).exists())

    def test_the_list_stays_fast_with_many_students(self):
        for n in range(30):
            self.student(n)
        client = self.as_user(self.boss)
        with self.assertNumQueries(7):
            page = client.get("/api/control/students/?page=1").json()
        self.assertEqual((len(page["results"]), page["total"], page["pages"]), (25, 30, 2))


class RecordFormTests(Base):
    def setUp(self):
        super().setUp()
        self.client = self.as_user(self.boss)

    def test_every_kind_of_record_opens(self):
        FacultyProfile.objects.create(overview="", vision="", mission="", dean_name="", dean_message="")
        for row in self.client.get("/api/control/records/").json()["results"]:
            res = self.client.get(f"/api/control/records/{row['key']}/")
            self.assertEqual(res.status_code, 200, row)
            self.assertTrue(res.json()["fields"])
        for hidden in ("votes", "audit", "users"):
            self.assertEqual(self.client.get(f"/api/control/records/{hidden}/").status_code, 404)

    def test_add_edit_and_delete(self):
        url = "/api/control/records/departments/"
        bad = self.client.post(url, {"name": "Physics"}, format="multipart")
        self.assertEqual(bad.status_code, 400)
        self.assertIn("overview", bad.json())
        body = {"name": "Physics", "short_description": "p", "overview": "p", "display_order": 1}
        made = self.client.post(url, body, format="multipart").json()
        res = self.client.patch(f"{url}{made['id']}/", {**body, "office_location": "Block B"}, format="multipart")
        self.assertEqual(res.json()["values"]["office_location"], "Block B")
        self.assertEqual(AuditLog.objects.get(action="RECORD_UPDATED").after, {"fields": ["office_location"]})
        self.assertEqual(self.client.delete(f"{url}{made['id']}/").status_code, 204)

    def test_photos_are_checked_and_cleaned(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media, True)
        photo = BytesIO()
        Image.new("RGB", (2400, 1200), "blue").save(photo, "JPEG")
        body = {"full_name": "Dr Ada", "position": "Lecturer", "is_published": "true"}
        with override_settings(MEDIA_ROOT=media):
            url = "/api/control/records/staff/"
            res = self.client.post(url, {**body, "photo": SimpleUploadedFile("a.jpg", photo.getvalue())}, format="multipart")
            self.assertEqual(res.status_code, 201, res.content)
            self.assertTrue(res.json()["values"]["photo"].endswith(".webp"))
            fake = self.client.post(url, {**body, "photo": SimpleUploadedFile("a.jpg", b"<html>")}, format="multipart")
            self.assertEqual(fake.status_code, 400)
            # Saving without choosing a file keeps the photo; asking to clear it removes it.
            detail = f"{url}{res.json()['id']}/"
            self.assertTrue(self.client.patch(detail, body, format="multipart").json()["values"]["photo"])
            self.assertIsNone(self.client.patch(detail, {**body, "photo-clear": "on"}, format="multipart").json()["values"]["photo"])
            pdf = {"title": "C", "version_label": "1", "version_date": "2026-01-01"}
            bad = self.client.post("/api/control/records/constitution/", {**pdf, "file": SimpleUploadedFile("c.html", b"<html>")}, format="multipart")
            self.assertEqual(bad.status_code, 400)

    def test_leaders_with_history_are_protected(self):
        leader = Leader.objects.create(full_name="Ada Obi")
        Tenure.objects.create(
            office=Office.objects.create(name="President"), leader=leader, session_label="2026", start_date=date(2026, 1, 1)
        )
        res = self.client.delete(f"/api/control/records/leaders/{leader.pk}/")
        self.assertEqual(res.status_code, 400)
        self.assertTrue(Leader.objects.filter(pk=leader.pk).exists())
        self.assertFalse(AuditLog.objects.filter(action="RECORD_DELETED").exists())

    def test_only_one_constitution_is_current(self):
        body = {"title": "BASSA Constitution", "version_date": "2026-01-01", "is_current": "true"}
        for label in ("First", "Second"):
            res = self.client.post("/api/control/records/constitution/", {**body, "version_label": label}, format="multipart")
            self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(ConstitutionVersion.objects.get(is_current=True).version_label, "Second")
        # A mistake in the form leaves the current one alone.
        res = self.client.post("/api/control/records/constitution/", {"is_current": "true"}, format="multipart")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(ConstitutionVersion.objects.get(is_current=True).version_label, "Second")


class RoleMigrationTests(TestCase):
    def test_editors_and_moderators_keep_their_work_but_leave_django_admin(self):
        from importlib import import_module

        from django.apps import apps

        from accounts.roles import admin_branches_for

        User = get_user_model()
        people = {}
        for role in ("Editor", "Moderator"):
            people[role] = User.objects.create_user(role, password=PASSWORD, is_staff=True)
            people[role].groups.add(Group.objects.create(name=role))
        tech = User.objects.create_superuser("tech", password=PASSWORD)
        import_module("accounts.migrations.0008_four_admin_roles").forwards(apps, None)
        self.assertEqual(admin_branches_for(people["Editor"]), ["creative"])
        self.assertEqual(admin_branches_for(people["Moderator"]), ["creative", "alert"])
        self.assertEqual(list(User.objects.filter(is_staff=True)), [tech])


class DashboardTests(Base):
    def test_each_admin_sees_only_their_own_dashboard(self):
        users = {"software": self.boss, "creative": self.creative, "alert": self.admin("al", ALERT_ADMIN), "electoral": self.admin("el", "Electoral Admin")}
        for area in users:
            for owner, user in users.items():
                expected = 200 if owner in (area, "software") else 403
                res = self.as_user(user).get(f"/api/control/dashboard/{area}/")
                self.assertEqual(res.status_code, expected, (area, owner))
                if expected == 200:
                    self.assertEqual(len(res.json()["tiles"]), 4)
                    self.assertEqual([len(s["values"]) for s in res.json()["chart"]["series"]], [8, 8])

    def test_weekly_chart_counts_land_in_the_right_week(self):
        now = timezone.now()
        for days in (0, 7, 7, 70):
            PublicPublication.objects.create(title="P", publisher_name="A", published_at=now - timedelta(days=days))
        chart = self.as_user(self.boss).get("/api/control/dashboard/software/").json()["chart"]
        self.assertEqual(chart["series"][1]["values"], [0, 0, 0, 0, 0, 0, 2, 1])

    def test_dashboards_never_show_report_text_or_votes(self):
        SafetyReport.objects.create(tracking_id="ALERT-1", category="OTHER_SAFETY", description="SECRET TEXT", contact_name="NAMED")
        body = self.as_user(self.boss).get("/api/control/dashboard/alert/").content.decode()
        self.assertIn("ALERT-1", body)
        self.assertNotIn("SECRET TEXT", body)
        self.assertNotIn("NAMED", body)
        self.assertNotIn("voter", self.as_user(self.boss).get("/api/control/dashboard/electoral/").content.decode())


class AdminAddressTests(TestCase):
    def test_the_panel_has_its_own_page_and_can_have_its_own_address(self):
        from pathlib import Path

        from django.test import RequestFactory

        from config.urls import admin_index, spa_index

        dist = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, dist, True)
        (dist / "index.html").write_text("MAIN")
        (dist / "admin.html").write_text("PANEL")

        def body(view, host):
            response = view(RequestFactory().get("/", HTTP_HOST=host))
            text = b"".join(response.streaming_content).decode()
            response.close()
            return text

        with override_settings(FRONTEND_DIST_DIR=dist, ALLOWED_HOSTS=["*"], ADMIN_SITE_HOST="admin.bassa.test"):
            self.assertEqual(body(admin_index, "bassa.test"), "PANEL")
            self.assertEqual(body(spa_index, "bassa.test"), "MAIN")
            self.assertEqual(body(spa_index, "admin.bassa.test"), "PANEL")

