from datetime import date
from io import StringIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.testing import member_client
from .models import Announcement, ConstitutionVersion, Department, StaffMember


class SeededApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", stdout=StringIO())

    def setUp(self):
        self.client = member_client()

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
        data = member_client().get(f"/api/staff/{member.pk}/").json()
        self.assertIsNone(data["photo_url"])

        member.photo_consent = True
        member.save()
        data = member_client().get(f"/api/staff/{member.pk}/").json()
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


class DemoAccountTests(TestCase):
    """The demo passwords are public, so no live site may keep those accounts usable."""

    def test_demo_accounts_are_switched_off_then_deleted_once_a_real_admin_exists(self):
        from django.contrib.auth import get_user_model
        from django.core.management import CommandError, call_command

        from faculty.management.commands.bootstrap_production import Command

        User = get_user_model()
        demo = User.objects.create_superuser("demo-admin", "demo@x.ng", "DemoAdmin!2026")
        User.objects.create_user("demo-student", password="DemoStudent!2026")
        with self.assertRaises(CommandError):
            call_command("remove_demo_accounts", "--confirm", verbosity=0)
        Command()._remove_demo_accounts()
        demo.refresh_from_db()
        self.assertFalse(demo.is_active)

        User.objects.create_superuser("tech", "tech@x.ng", "pw-123456!")
        Command()._remove_demo_accounts()
        self.assertEqual(list(User.objects.values_list("username", flat=True)), ["tech"])


@override_settings(MEDIA_ROOT="test-bootstrap-media-tmp")
class BootstrapRestartTests(TestCase):
    """The bootstrap runs on every restart, so it must leave a live site alone."""

    @classmethod
    def tearDownClass(cls):
        import shutil

        shutil.rmtree("test-bootstrap-media-tmp", ignore_errors=True)
        super().tearDownClass()

    def bootstrap(self):
        call_command("bootstrap_production", stdout=StringIO())

    def test_fresh_site_has_no_elections_and_restart_keeps_admin_changes(self):
        from pathlib import Path

        from django.conf import settings

        from elections.models import Election
        from leadership.models import Leader, Office, Tenure

        self.bootstrap()
        self.assertFalse(Election.objects.exists())

        office = Office.objects.get(slug="president")
        tenure = Tenure.objects.get(office=office, end_date__isnull=True)
        old = tenure.leader
        photo = Path(settings.MEDIA_ROOT) / str(old.photo)
        self.assertTrue(photo.exists())
        tenure.leader = Leader.objects.create(full_name="Newly Elected")
        tenure.save()
        Leader.objects.filter(pk=old.pk).update(photo_consent=False, phone="")
        photo.unlink()
        kept = Leader.objects.filter(photo_consent=True, photo__startswith="leaders/").first()
        kept_photo = Path(settings.MEDIA_ROOT) / str(kept.photo)
        kept_photo.unlink()
        Department.objects.filter(slug="physics").delete()

        self.bootstrap()
        tenure.refresh_from_db()
        old.refresh_from_db()
        self.assertEqual(tenure.leader.full_name, "Newly Elected")
        self.assertEqual((old.photo_consent, old.phone), (False, ""))
        self.assertFalse(photo.exists())
        self.assertTrue(kept_photo.exists())
        self.assertFalse(Department.objects.filter(slug="physics").exists())

    def test_sample_ballot_from_an_earlier_deploy_is_retired_once(self):
        from django.contrib.auth import get_user_model

        from elections.models import CandidateApplication, Election

        call_command("seed", stdout=StringIO())
        call_command("seed_elections", stdout=StringIO())
        real_election = Election.objects.get(election_type="SENATE")
        real = CandidateApplication.objects.create(
            applicant=get_user_model().objects.create_user("real"), position=real_election.positions.first(),
            full_name="Real", matric_number="UAT/1/1", student_class="300L", cgpa=4,
            payment_status="PAID", screening_status="APPROVED",
        )
        self.bootstrap()
        self.assertEqual(list(CandidateApplication.objects.filter(screening_status="APPROVED")), [real])
        self.assertEqual(list(Election.objects.filter(voting_open=True)), [real_election])

        # An admin who reopens an election or reinstates a candidate is not overruled.
        Election.objects.update(voting_open=True)
        CandidateApplication.objects.update(screening_status="APPROVED")
        self.bootstrap()
        self.assertFalse(Election.objects.filter(voting_open=False).exists())
        self.assertFalse(CandidateApplication.objects.exclude(screening_status="APPROVED").exists())


class CachingTests(TestCase):
    def test_only_fingerprinted_files_are_kept_for_good(self):
        from django.conf import settings

        check = settings.WHITENOISE_IMMUTABLE_FILE_TEST
        self.assertTrue(check("", "/assets/index-B-0Vt3Zi.css"))
        self.assertTrue(check("", "/assets/Voting-DtJxOlMs.js"))
        for url in ("/index.html", "/images/logo.png", "/docs/BASSA_Constitution.pdf"):
            self.assertFalse(check("", url))

    def test_public_uploads_are_cached_and_private_ones_are_not(self):
        import tempfile
        from pathlib import Path

        from django.contrib.auth import get_user_model

        with tempfile.TemporaryDirectory() as root, override_settings(MEDIA_ROOT=root):
            for name in ("blog/a.png", "elections/receipts/b.png"):
                path = Path(root) / name
                path.parent.mkdir(parents=True)
                path.write_bytes(b"\x89PNG\r\n\x1a\n")
            self.client.force_login(get_user_model().objects.create_superuser("root", "root@x.ng", "x"))
            headers = {}
            for name in ("blog/a.png", "elections/receipts/b.png"):
                response = self.client.get(f"/media/{name}")
                headers[name] = response["Cache-Control"]
                response.close()
        self.assertEqual(headers["blog/a.png"], "public, max-age=86400")
        self.assertEqual(headers["elections/receipts/b.png"], "private, no-store")


@override_settings(MEDIA_ROOT="test-bootstrap-media-tmp")
class NoInventedContentTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        import shutil

        shutil.rmtree("test-bootstrap-media-tmp", ignore_errors=True)
        super().tearDownClass()

    def clean(self, **options):
        out = StringIO()
        call_command("remove_sample_data", stdout=out, **options)
        return out.getvalue()

    def test_fresh_site_loads_only_real_content(self):
        call_command("bootstrap_production", stdout=StringIO())
        self.assertIn("No sample content found", self.clean())
        client = member_client()
        self.assertEqual(client.get("/api/publications/notifications/").json()["items"], [])
        self.assertEqual(client.get("/api/announcements/").json(), [])
        self.assertEqual(client.get("/api/staff/").json(), [])
        self.assertEqual(client.get("/api/faculty/").status_code, 200)
        self.assertEqual(client.get("/api/scams/").json()["red_flags"][0]["title"][:7], "Someone")
        self.assertEqual(client.get("/api/contact/").json()["welfare_name"], "Comr. Emmanuel Captain")

    def test_a_live_site_is_tidied_once_and_people_are_kept(self):
        from django.contrib.auth import get_user_model

        from publications.models import PublicPublication

        for command in ("seed", "seed_scams", "seed_leaders", "setup_roles", "seed_guides", "seed_blog",
                        "seed_alumni", "seed_elections", "seed_publications", "seed_showcase"):
            call_command(command, stdout=StringIO())
        User = get_user_model()
        boss = User.objects.create_superuser("bassa-admin", "boss@example.com", "x")  # has no name yet
        student = User.objects.create_user("member-1", "real@example.com", "x", first_name="Real", last_name="Person")
        User.objects.create_user("demo-student", "demo@example.com", "x")
        PublicPublication.objects.create(title="From a real person", publisher_name="Real Person", publisher_type="STUDENT", uploaded_by=student)

        call_command("bootstrap_production", stdout=StringIO())
        self.assertEqual(set(User.objects.values_list("username", flat=True)), {"bassa-admin", "member-1", "bassa-official"})
        posts = member_client().get("/api/publications/").json()["results"]
        self.assertEqual(
            [(p["title"], p["publisher_name"], p["is_official"], len(p["images"])) for p in posts],
            [
                ("Introducing the BASSA Digital Platform", "BASSA", True, 1),
                ("From a real person", "Real Person", False, 0),
                ("Happy New Year 2027", "BASSA", True, 1),
                ("BASSA Back to School Picnic: We’re Outside 1.0", "BASSA", True, 1),
            ],
        )
        self.assertEqual([p["author_handle"] for p in posts if p["is_official"]], ["bassa"] * 3)
        self.assertTrue(posts[0]["video_url"].endswith(".mp4"))
        self.assertIn("anticipate the official launch", posts[0]["summary"])
        self.assertIn("#BASSADigital", posts[0]["summary"])
        self.assertEqual(member_client().get("/api/announcements/").json(), [])
        self.assertEqual(member_client().get("/api/guides/").json()["guides"], [])
        self.assertEqual(PublicPublication.objects.get(title="Happy New Year 2027").uploaded_by, boss)

        # What an admin does afterwards stays as it is.
        PublicPublication.objects.filter(title="Happy New Year 2027").delete()
        call_command("bootstrap_production", stdout=StringIO())
        self.assertFalse(PublicPublication.objects.filter(title="Happy New Year 2027").exists())

    def test_cleanup_keeps_what_people_added(self):
        from blog.models import BlogCategory, BlogPost
        from leadership.models import Leader

        for command in ("seed", "seed_scams", "seed_leaders", "setup_roles", "seed_guides", "seed_blog",
                        "seed_alumni", "seed_elections", "seed_publications", "seed_showcase"):
            call_command(command, stdout=StringIO())
        BlogPost.objects.create(title="Real", excerpt="r", body="r", category=BlogCategory.objects.first())
        edited = Announcement.objects.get(title="BASSA general meeting")
        edited.body = "Rewritten by an admin."
        edited.save()
        real_staff = StaffMember.objects.first()
        real_staff.official_email = "real@uat.edu.ng"
        real_staff.save()
        used = Leader.objects.filter(tenures__end_date__isnull=True).first()
        used.phone = "0800"
        used.save()

        self.assertIn("Nothing was changed", self.clean())
        self.assertGreater(StaffMember.objects.count(), 1)
        self.clean(confirm=True)
        self.assertEqual([p.title for p in BlogPost.objects.all()], ["Real"])
        self.assertIn(edited, Announcement.objects.all())
        self.assertEqual(list(StaffMember.objects.all()), [real_staff])
        self.assertEqual(list(Leader.objects.all()), [used])
        self.assertEqual(Department.objects.count(), 10)
        self.assertFalse(Department.objects.exclude(contact_email="").exists())
        self.assertIn("No sample content found", self.clean())


class DatabaseAddressTests(TestCase):
    def test_encryption_and_special_characters_survive(self):
        from config.database import database_from_url

        db = database_from_url("postgresql://bassa:p%40ss@x.example.dev:5433/main?sslmode=require")
        self.assertEqual((db["PASSWORD"], db["HOST"], db["PORT"], db["NAME"]), ("p@ss", "x.example.dev", "5433", "main"))
        self.assertEqual(db["OPTIONS"]["sslmode"], "require")
        self.assertNotIn("sslmode", database_from_url("postgres://u:p@h/db")["OPTIONS"])
