from datetime import date
from io import StringIO
import re

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from audit.models import AuditLog

from . import services
from .models import FeeSchedule, PaymentChannel, SafetyReport, SafetyStatus

ALERT_ID_PATTERN = re.compile(r"^ALERT-[23456789A-HJ-NP-Z]{4}-[23456789A-HJ-NP-Z]{4}$")


class ScamAwarenessApiTests(TestCase):
    def test_empty_database_returns_null_schedule(self):
        data = APIClient().get("/api/scams/").json()
        self.assertIsNone(data["schedule"])
        self.assertEqual(data["channels"], [])
        self.assertEqual(data["red_flags"], [])

    def test_seeded_content_is_marked_as_sample(self):
        call_command("seed_scams", stdout=StringIO())
        data = APIClient().get("/api/scams/").json()
        self.assertTrue(data["schedule"]["is_sample"])
        self.assertEqual(len(data["schedule"]["fees"]), 5)
        self.assertEqual(data["schedule"]["fees"][0]["amount_naira"], "50000.00")
        self.assertEqual(len(data["red_flags"]), 6)

    def test_unpublished_channels_are_hidden(self):
        call_command("seed_scams", stdout=StringIO())
        PaymentChannel.objects.filter(name__startswith="Bursary").update(is_published=False)
        names = [c["name"] for c in APIClient().get("/api/scams/").json()["channels"]]
        self.assertEqual(names, ["UAT Academic Portal"])

    def test_only_one_current_schedule(self):
        call_command("seed_scams", stdout=StringIO())
        with self.assertRaises(IntegrityError), transaction.atomic():
            FeeSchedule.objects.create(
                session_label="2027/2028",
                effective_date=date(2027, 9, 1),
                source="Test",
                verified_by="Test",
                last_verified=date(2027, 8, 1),
                is_current=True,
            )


class SafetyReportApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def post(self, **data):
        body = {
            "category": "LECTURER_MISCONDUCT",
            "urgency": "URGENT",
            "accused_role": "LECTURER_STAFF",
            "location_or_department": "Department of Computer Science",
            "description": "A lecturer threatened to fail me unless I met him privately off campus.",
            **data,
        }
        return self.client.post("/api/scams/reports/", body, format="json")

    def test_anonymous_report_strips_identity_even_when_logged_in(self):
        user = get_user_model().objects.create_user("stu", "stu@example.com", "pw-123456!")
        self.client.force_login(user)
        response = self.post(
            is_anonymous=True,
            contact_name="Ada",
            contact_email="ada@example.com",
            contact_phone="08012345678",
        )
        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertRegex(payload["tracking_id"], ALERT_ID_PATTERN)
        saved = SafetyReport.objects.get()
        self.assertEqual((saved.contact_name, saved.contact_email, saved.contact_phone, saved.submitter), ("", "", "", None))

    def test_named_report_keeps_optional_contact_and_supports_all_categories(self):
        for cat in ("PHYSICAL_BULLYING", "CYBER_BULLYING", "THREAT_INTIMIDATION", "CHEATED_EXTORTION"):
            res = self.post(
                category=cat,
                is_anonymous=False,
                contact_name="Chidi",
                contact_email="chidi@example.com",
                contact_phone="08099998888",
            )
            self.assertEqual(res.status_code, 201)
        self.assertEqual(SafetyReport.objects.count(), 4)

    def test_validation_and_spam_trap(self):
        self.assertEqual(self.post(description="short").status_code, 400)
        self.assertEqual(self.post(category="INVALID").status_code, 400)
        self.assertEqual(self.post(website="http://spam.example").status_code, 400)
        self.assertEqual(SafetyReport.objects.count(), 0)

    def test_requires_csrf_token(self):
        strict = APIClient(enforce_csrf_checks=True)
        response = strict.post(
            "/api/scams/reports/",
            {"category": "CYBER_BULLYING", "description": "Someone is sharing edited photos of me in a group chat."},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_status_lookup_hides_description_and_identity(self):
        report = services.submit_safety_report(
            category="THREAT_INTIMIDATION",
            urgency="URGENT",
            accused_role="FELLOW_STUDENT",
            description="Repeated threats outside the science lecture theatre.",
            is_anonymous=False,
            contact_name="Ada",
            contact_email="ada@example.com",
        )
        report.status = SafetyStatus.ACTION_TAKEN
        report.public_response = "Escalated to the Student Disciplinary & Welfare Panel."
        report.save()

        res = self.client.post("/api/scams/reports/status/", {"tracking_id": report.tracking_id.lower()}, format="json")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status_label"], "Action taken")
        self.assertEqual(data["public_response"], "Escalated to the Student Disciplinary & Welfare Panel.")
        self.assertNotIn("description", data)
        self.assertNotIn("internal_notes", data)
        self.assertNotIn("contact_email", data)

    def test_unknown_and_malformed_ids_return_same_404(self):
        unknown = self.client.post("/api/scams/reports/status/", {"tracking_id": "ALERT-2222-2222"}, format="json")
        malformed = self.client.post("/api/scams/reports/status/", {"tracking_id": "not-an-id"}, format="json")
        self.assertEqual(unknown.status_code, 404)
        self.assertEqual(unknown.json(), malformed.json())


class SafetyReportModerationTests(TestCase):
    def setUp(self):
        User = get_user_model()
        moderators = Group.objects.create(name="Moderator")
        self.mod = User.objects.create_user("mod", "mod@example.com", "pw-123456!", is_staff=True)
        self.mod.groups.add(moderators)
        self.editor = User.objects.create_user("ed", "ed@example.com", "pw-123456!", is_staff=True)
        self.report = services.submit_safety_report(
            category="PHYSICAL_BULLYING",
            urgency="URGENT",
            accused_role="FELLOW_STUDENT",
            description="Assaulted near the faculty walkway after practicals.",
            is_anonymous=True,
        )
        self.url = f"/django-admin/scams/safetyreport/{self.report.pk}/change/"

    def test_non_moderator_staff_cannot_access_safety_reports(self):
        self.client.force_login(self.editor)
        self.assertEqual(self.client.get("/django-admin/scams/safetyreport/").status_code, 403)

    def test_action_taken_requires_public_response_and_audits_status_only(self):
        self.client.force_login(self.mod)
        bad = self.client.post(self.url, {"status": "ACTION_TAKEN", "public_response": "", "internal_notes": ""})
        self.assertEqual(bad.status_code, 200)
        self.report.refresh_from_db()
        self.assertEqual(self.report.status, SafetyStatus.RECEIVED)

        ok = self.client.post(
            self.url,
            {"status": "ACTION_TAKEN", "public_response": "Welfare team has opened a formal investigation.", "internal_notes": ""},
        )
        self.assertEqual(ok.status_code, 302)
        self.report.refresh_from_db()
        self.assertIsNotNone(self.report.responded_at)
        log = AuditLog.objects.get(action="SAFETY_REPORT_STATUS_CHANGED")
        self.assertEqual((log.before, log.after), ({"status": "RECEIVED"}, {"status": "ACTION_TAKEN"}))
        self.assertNotIn("walkway", str(log.before) + str(log.after))
