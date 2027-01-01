from datetime import date
from io import StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase

from accounts.testing import member_client
from audit.models import AuditLog

from . import services
from .models import Leader, Office, Tenure


class ChangeTenureTests(TestCase):
    """Blueprint 6.1: overlap, backdating and rollback."""

    def setUp(self):
        self.office = Office.objects.create(name="President")
        self.ada = Leader.objects.create(full_name="Ada")
        self.bayo = Leader.objects.create(full_name="Bayo")

    def test_first_tenure_is_open_and_audited(self):
        tenure = services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        self.assertIsNone(tenure.end_date)
        log = AuditLog.objects.get()
        self.assertEqual(log.action, "TENURE_CHANGED")
        self.assertIsNone(log.before)
        self.assertEqual(log.after["leader_id"], self.ada.pk)

    def test_new_tenure_closes_current_the_day_before(self):
        first = services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        services.change_tenure(self.office, self.bayo, "2026/2027", date(2026, 10, 1))
        first.refresh_from_db()
        self.assertEqual(first.end_date, date(2026, 9, 30))
        self.assertEqual(Tenure.objects.filter(office=self.office, end_date__isnull=True).get().leader, self.bayo)

    def test_backdating_before_current_start_is_rejected(self):
        services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        with self.assertRaises(services.TenureError):
            services.change_tenure(self.office, self.bayo, "2024/2025", date(2024, 10, 1))
        self.assertEqual(Tenure.objects.count(), 1)

    def test_same_start_date_is_rejected(self):
        services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        with self.assertRaises(services.TenureError):
            services.change_tenure(self.office, self.bayo, "2025/2026", date(2025, 10, 1))

    def test_cannot_overlap_last_closed_tenure_when_vacant(self):
        services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        services.end_current_tenure(self.office, date(2026, 6, 30))
        with self.assertRaises(services.TenureError):
            services.change_tenure(self.office, self.bayo, "2025/2026", date(2026, 6, 1))
        services.change_tenure(self.office, self.bayo, "2026/2027", date(2026, 7, 1))

    def test_failed_audit_write_rolls_back_everything(self):
        first = services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        with mock.patch("leadership.services.record", side_effect=RuntimeError("audit down")):
            with self.assertRaises(RuntimeError):
                services.change_tenure(self.office, self.bayo, "2026/2027", date(2026, 10, 1))
        first.refresh_from_db()
        self.assertIsNone(first.end_date)
        self.assertEqual(Tenure.objects.count(), 1)

    def test_database_allows_only_one_open_tenure(self):
        services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        with self.assertRaises(IntegrityError), transaction.atomic():
            Tenure.objects.create(office=self.office, leader=self.bayo, session_label="x", start_date=date(2026, 1, 1))

    def test_end_before_start_is_rejected(self):
        services.change_tenure(self.office, self.ada, "2025/2026", date(2025, 10, 1))
        with self.assertRaises(services.TenureError):
            services.end_current_tenure(self.office, date(2025, 9, 1))

    def test_ending_a_vacant_office_is_rejected(self):
        with self.assertRaises(services.TenureError):
            services.end_current_tenure(self.office, date(2025, 9, 1))


class LeadershipApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_leaders", stdout=StringIO())

    def setUp(self):
        self.client = member_client()

    def test_current_lists_every_office_with_holder_or_vacant(self):
        data = self.client.get("/api/leadership/current/").json()
        self.assertEqual(len(data), 8)
        president = next(o for o in data if o["slug"] == "president")
        self.assertEqual(president["current"]["leader"]["full_name"], "Esther Owei")
        sports = next(o for o in data if o["slug"] == "director-of-sports")
        self.assertIsNone(sports["current"])

    def test_past_has_only_closed_tenures_newest_first(self):
        data = self.client.get("/api/leadership/past/").json()
        self.assertTrue(all(not t["is_current"] for t in data))
        self.assertEqual(data[0]["session_label"], "2025/2026")

    def test_office_history_is_complete(self):
        data = self.client.get("/api/leadership/offices/president/").json()
        names = [t["leader"]["full_name"] for t in data["history"]]
        self.assertEqual(names, ["Esther Owei", "Preye Alagoa", "Ifeanyi Okafor", "Tamara Ebiakpo"])

    def test_leader_profile_lists_every_office_held(self):
        leader = Leader.objects.get(full_name="Ifeanyi Okafor")
        data = self.client.get(f"/api/leadership/people/{leader.pk}/").json()
        self.assertEqual({t["office"]["name"] for t in data["tenures"]}, {"President", "Vice President"})

    def test_unknown_office_and_person_return_404(self):
        self.assertEqual(self.client.get("/api/leadership/offices/nope/").status_code, 404)
        self.assertEqual(self.client.get("/api/leadership/people/99999/").status_code, 404)


class TenureManagerAdminTests(TestCase):
    """Blueprint D8: only super admins can change holders."""

    def setUp(self):
        User = get_user_model()
        self.office = Office.objects.create(name="Treasurer")
        self.staff = User.objects.create_user("editor", "editor@example.com", "pw-123456!", is_staff=True)
        self.boss = User.objects.create_superuser("boss", "boss@example.com", "pw-123456!")
        self.url = f"/django-admin/leadership/office/{self.office.pk}/change-holder/"

    def test_staff_without_super_admin_is_refused(self):
        self.client.force_login(self.staff)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_super_admin_can_add_holder_and_it_is_audited(self):
        self.client.force_login(self.boss)
        response = self.client.post(self.url, {
            "new_leader_name": "New Student", "session_label": "2026/2027", "start_date": "2026-10-01",
        })
        self.assertEqual(response.status_code, 302)
        tenure = Tenure.objects.get(office=self.office)
        self.assertEqual(tenure.leader.full_name, "New Student")
        self.assertEqual(AuditLog.objects.get().actor, self.boss)

    def test_rejected_change_does_not_create_a_leader(self):
        Tenure.objects.create(
            office=self.office, leader=Leader.objects.create(full_name="Old"), session_label="x", start_date=date(2026, 10, 1)
        )
        self.client.force_login(self.boss)
        response = self.client.post(self.url, {
            "new_leader_name": "Too Early", "session_label": "x", "start_date": "2026-01-01",
        })
        self.assertEqual(response.status_code, 200)
        self.assertFalse(Leader.objects.filter(full_name="Too Early").exists())
