from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.handles import ensure_handle
from accounts.roles import CREATIVE_ADMIN, SUPER_ADMIN
from audit.models import AuditLog
from publications.models import PublicPublication, PublisherType

from .models import AccountReport, HelpMessage

PASSWORD = "Str0ng!Pass2026"


class Base(TestCase):
    def setUp(self):
        cache.clear()
        self.ada, self.ben, self.cy = (self.person(n) for n in ("Ada", "Ben", "Cy"))
        self.boss = self.person("Boss", SUPER_ADMIN)
        self.as_ada, self.as_ben, self.as_cy, self.as_boss = (self.client_for(u) for u in (self.ada, self.ben, self.cy, self.boss))

    def person(self, name, group=None):
        user = get_user_model().objects.create_user(f"u-{name}", f"{name.lower()}@x.ng", PASSWORD, first_name=name, last_name="Obi")
        if group:
            user.groups.add(Group.objects.get_or_create(name=group)[0])
        ensure_handle(user)
        return user

    def client_for(self, user):
        client = APIClient()
        client.force_login(user)
        return client

    def notices(self, client):
        return [n["text"] for n in client.get("/api/auth/notices/").json()["notices"]]


class ReportTests(Base):
    def report(self, client, handle="ben_obi", **data):
        return client.post(f"/api/people/{handle}/report/", {"reason": "SCAM", **data}, format="json")

    def test_a_report_reaches_the_super_admin_and_not_the_person(self):
        post = PublicPublication.objects.create(title="Cheap phones", publisher_type=PublisherType.BRAND, uploaded_by=self.ben, publisher_name="Ben")
        self.assertEqual(self.report(self.as_ada, details="Took my money", post=post.slug).status_code, 201)
        self.assertEqual(self.report(self.as_ada).status_code, 409)
        self.assertEqual(self.notices(self.as_boss), ["Ben Obi's account was reported"])
        self.assertEqual(self.notices(self.as_ben), [])
        seen = self.as_boss.get("/api/control/reports/").json()
        self.assertEqual((seen["open"], seen["results"][0]["reporter"], seen["results"][0]["post"]["slug"]), (1, "Ada Obi", post.slug))

    def test_who_and_what_can_be_reported(self):
        self.assertEqual(self.report(APIClient()).status_code, 403)
        self.assertEqual(self.report(self.as_ben).status_code, 400)
        self.assertEqual(self.report(self.as_ada, "bassa").status_code, 400)
        self.assertEqual(self.report(self.as_ada, "nobody_here").status_code, 404)
        self.assertEqual(self.report(self.as_ada, reason="BORING").status_code, 400)
        self.assertEqual(self.report(self.as_ada, reason="OTHER").status_code, 400)
        # Somebody else's post is not evidence about Ben.
        other = PublicPublication.objects.create(title="Mine", publisher_type=PublisherType.STUDENT, uploaded_by=self.cy, publisher_name="Cy")
        self.report(self.as_ada, post=other.slug)
        self.assertIsNone(AccountReport.objects.get().post)

    def test_suspending_closes_every_report_and_tells_people_only_their_part(self):
        self.report(self.as_ada)
        self.report(self.as_cy, reason="ABUSE")
        pk = AccountReport.objects.last().pk
        url = f"/api/control/reports/{pk}/"
        for who in (self.as_ada, self.client_for(self.person("Cree", CREATIVE_ADMIN))):
            self.assertEqual(who.post(url, {"action": "suspend", "note": "Scam"}, format="json").status_code, 403)
            self.assertEqual(who.get("/api/control/reports/").status_code, 403)
        self.assertEqual(self.as_boss.post(url, {"action": "suspend"}, format="json").status_code, 400)
        res = self.as_boss.post(url, {"action": "suspend", "note": "Selling goods that do not exist"}, format="json")
        self.assertEqual((res.status_code, res.json()["status"]), (200, "SUSPENDED"))
        self.ben.refresh_from_db()
        self.assertFalse(self.ben.is_active)
        self.assertFalse(self.as_ben.get("/api/auth/me/").json()["authenticated"])
        self.assertIn("Selling goods", mail.outbox[-1].body)
        self.assertNotIn("Ada", mail.outbox[-1].body)
        self.assertEqual(AccountReport.objects.filter(status="OPEN").count(), 0)
        self.assertNotIn("suspend", self.notices(self.as_cy)[0].lower())
        self.assertTrue(AuditLog.objects.filter(action="REPORT_HANDLED").exists())
        self.assertEqual(self.as_ada.post(f"{url}let-back-in/").status_code, 403)
        self.assertTrue(self.as_boss.post(f"{url}let-back-in/").json()["person_active"])
        self.ben.refresh_from_db()
        self.assertTrue(self.ben.is_active)

    def test_a_warning_is_told_and_a_dismissal_is_not(self):
        self.report(self.as_ada)
        url = f"/api/control/reports/{AccountReport.objects.get().pk}/"
        self.as_boss.post(url, {"action": "warn", "note": "Please do not insult people"}, format="json")
        self.assertEqual(self.notices(self.as_ben), ["A warning from BASSA: Please do not insult people"])
        self.report(self.as_cy)
        url = f"/api/control/reports/{AccountReport.objects.filter(status='OPEN').get().pk}/"
        self.assertEqual(self.as_boss.post(url, {"action": "dismiss"}, format="json").status_code, 200)
        self.assertEqual(len(self.notices(self.as_ben)), 1)

    def test_a_super_admin_is_not_judged_by_themselves_or_removed_by_an_equal(self):
        other = self.person("Other", SUPER_ADMIN)
        self.report(self.as_ada, "boss_obi")
        self.report(self.as_ada, "other_obi")
        about_me = AccountReport.objects.get(person=self.boss).pk
        about_other = AccountReport.objects.get(person=other).pk
        for pk in (about_me, about_other):
            res = self.as_boss.post(f"/api/control/reports/{pk}/", {"action": "suspend", "note": "No reason"}, format="json")
            self.assertEqual(res.status_code, 403)


class HelpTests(Base):
    ask = {"topic": "ACCOUNT", "message": "I cannot open my account"}

    def test_a_member_asks_and_reads_the_reply_in_the_app(self):
        res = self.as_ada.post("/api/support/help/", {**self.ask, "name": "Someone Else", "email": "other@x.ng"}, format="json")
        self.assertEqual(res.status_code, 201)
        saved = HelpMessage.objects.get()
        self.assertEqual((saved.name, saved.email, saved.user), ("Ada Obi", "ada@x.ng", self.ada))
        self.assertEqual(self.notices(self.as_boss), ["Ada Obi asked for help: signing in or my account"])
        res = self.as_boss.post(f"/api/control/help/{saved.pk}/", {"reply": "Use Forgot password."}, format="json")
        self.assertEqual((res.status_code, res.json()["emailed"]), (200, True))
        self.assertEqual(mail.outbox[-1].to, ["ada@x.ng"])
        self.assertEqual(self.notices(self.as_ada), ["BASSA replied to your message"])
        self.assertEqual(self.as_ada.get("/api/support/help/mine/").json()["results"][0]["reply"], "Use Forgot password.")
        self.assertEqual(self.as_ben.get("/api/support/help/mine/").json()["results"], [])
        self.assertEqual(self.as_ada.get("/api/control/help/").status_code, 403)

    def test_a_visitor_needs_a_name_and_email_and_keeps_the_message_open_if_email_fails(self):
        visitor = APIClient()
        self.assertEqual(visitor.post("/api/support/help/", self.ask, format="json").status_code, 400)
        full = {**self.ask, "name": "Tari Bello", "email": "tari@x.ng"}
        self.assertEqual(visitor.post("/api/support/help/", {**full, "website": "spam"}, format="json").status_code, 400)
        self.assertEqual(visitor.post("/api/support/help/", full, format="json").status_code, 201)
        url = f"/api/control/help/{HelpMessage.objects.get().pk}/"
        with mock.patch("control.views_support.send", side_effect=OSError("blocked")):
            self.assertEqual(self.as_boss.post(url, {"reply": "Hello"}, format="json").status_code, 503)
        self.assertEqual(self.as_boss.get("/api/control/help/").json()["open"], 1)
        self.assertEqual(self.as_boss.post(url, {"reply": "Hello"}, format="json").status_code, 200)

    def test_flooding_is_limited(self):
        codes = [self.as_ada.post("/api/support/help/", self.ask, format="json").status_code for _ in range(12)]
        self.assertEqual(codes, [201] * 10 + [429] * 2)
