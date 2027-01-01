from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from audit.models import AuditLog

from .models import RemovalRequest, RequestStatus

VALID = {
    "full_name": "Ada Okafor",
    "email": "ada@example.com",
    "relationship": "ALUMNI",
    "details": "Please remove my photo from the Treasurer history page.",
}


class RemovalRequestTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        User = get_user_model()
        self.boss = User.objects.create_superuser("boss", "boss@example.com", "pw-123456!")
        self.mod = User.objects.create_user("mod", "mod@example.com", "pw-123456!", is_staff=True)

    def post(self, **changes):
        return self.client.post("/api/privacy/requests/", {**VALID, **changes}, format="json")

    def test_creates_ticket_and_emails_super_admins_without_details(self):
        response = self.post()
        self.assertEqual(response.status_code, 201)
        self.assertRegex(response.json()["reference"], r"^BASSA-P-[23456789A-HJ-NP-Z]{6}$")
        self.assertEqual(RemovalRequest.objects.get().email, "ada@example.com")
        self.assertEqual(mail.outbox[0].to, ["boss@example.com"])
        self.assertNotIn("photo", mail.outbox[0].body)

    def test_validation(self):
        # Rejected attempts also count toward the limit, so reset it between checks.
        for bad in ({"email": "nope"}, {"details": "short"}, {"relationship": "KING"}, {"website": "spam"}):
            cache.clear()
            self.assertEqual(self.post(**bad).status_code, 400, bad)
        self.assertFalse(RemovalRequest.objects.exists())

    def test_fourth_request_in_an_hour_is_throttled(self):
        for _ in range(3):
            self.assertEqual(self.post().status_code, 201)
        self.assertEqual(self.post().status_code, 429)

    def test_only_super_admins_see_requests(self):
        self.post()
        self.client.force_login(self.mod)
        self.assertEqual(self.client.get("/django-admin/privacy/removalrequest/").status_code, 403)

    def test_marking_done_records_who_and_when(self):
        self.post()
        request = RemovalRequest.objects.get()
        self.client.force_login(self.boss)
        response = self.client.post(
            f"/django-admin/privacy/removalrequest/{request.pk}/change/",
            {"status": RequestStatus.DONE, "resolution_note": "Photo removed and person emailed."},
        )
        self.assertEqual(response.status_code, 302)
        request.refresh_from_db()
        self.assertEqual(request.handled_by, self.boss)
        self.assertIsNotNone(request.completed_at)
        self.assertTrue(AuditLog.objects.filter(action="PRIVACY_REQUEST_STATUS_CHANGED").exists())
