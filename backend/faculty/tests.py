from datetime import date
from io import StringIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import ConstitutionVersion, Department, StaffMember


class SeededApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", stdout=StringIO())

    def setUp(self):
        self.client = APIClient()

    def test_department_list_includes_hod(self):
        response = self.client.get("/api/departments/")
        self.assertEqual(response.status_code, 200)
        cs = next(d for d in response.json() if d["slug"] == "computer-science")
        self.assertEqual(cs["hod"]["display_name"], "Dr. Preye Ogbotobo")
        self.assertEqual(cs["programme_count"], 2)

    def test_unknown_department_returns_404(self):
        self.assertEqual(self.client.get("/api/departments/not-real/").status_code, 404)

    def test_unpublished_staff_are_hidden(self):
        member = StaffMember.objects.get(full_name="Daniel Okon")
        member.is_published = False
        member.save()
        names = [s["display_name"] for s in self.client.get("/api/staff/").json()]
        self.assertNotIn("Mr. Daniel Okon", names)
        self.assertEqual(self.client.get(f"/api/staff/{member.pk}/").status_code, 404)

    def test_staff_filter_by_department(self):
        data = self.client.get("/api/staff/?department=physics").json()
        self.assertTrue(data)
        self.assertTrue(all(s["department"]["slug"] == "physics" for s in data))

    def test_search_groups_results(self):
        data = self.client.get("/api/search/?q=chem").json()
        self.assertTrue(any(d["slug"] == "chemistry" for d in data["departments"]))

    def test_announcement_limit_is_clamped(self):
        self.assertEqual(len(self.client.get("/api/announcements/?limit=abc").json()), 3)

    def test_only_one_current_constitution(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            ConstitutionVersion.objects.create(
                version_label="Second", version_date=date(2026, 11, 1), is_current=True
            )


@override_settings(MEDIA_ROOT="test-media-tmp")
class PhotoConsentTests(TestCase):
    def test_photo_hidden_without_consent(self):
        department = Department.objects.create(name="Test", short_description="t", overview="t")
        image = SimpleUploadedFile("p.gif", b"GIF89a\x01\x00\x01\x00\x00\x00\x00;", "image/gif")
        member = StaffMember.objects.create(
            full_name="No Consent", position="Lecturer", department=department, photo=image
        )
        data = APIClient().get(f"/api/staff/{member.pk}/").json()
        self.assertIsNone(data["photo_url"])

        member.photo_consent = True
        member.save()
        data = APIClient().get(f"/api/staff/{member.pk}/").json()
        self.assertTrue(data["photo_url"].endswith(".gif"))

    @classmethod
    def tearDownClass(cls):
        import shutil

        shutil.rmtree("test-media-tmp", ignore_errors=True)
        super().tearDownClass()


@override_settings(MEDIA_ROOT="test-bootstrap-media-tmp")
class BootstrapProductionTests(TestCase):
    def test_bootstrap_production_populates_10_departments_and_11_executives(self):
        call_command("bootstrap_production", stdout=StringIO())
        client = APIClient()
        depts = client.get("/api/departments/").json()
        self.assertEqual(len(depts), 10)
        execs = client.get("/api/leadership/current/").json()
        self.assertEqual(len(execs), 11)
        pres = next(e for e in execs if e["slug"] == "president")
        self.assertEqual(pres["current"]["leader"]["full_name"], "Dimaro T. Godsgift")

    @classmethod
    def tearDownClass(cls):
        import shutil

        shutil.rmtree("test-bootstrap-media-tmp", ignore_errors=True)
        super().tearDownClass()
