from datetime import date
from io import StringIO

from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from .models import FeeSchedule, PaymentChannel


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
