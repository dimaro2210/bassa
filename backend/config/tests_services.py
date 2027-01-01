import io
import urllib.error
from datetime import date
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.test import SimpleTestCase, TestCase, override_settings
from redis.exceptions import ConnectionError as RedisConnectionError
from rest_framework.test import APIClient

from accounts.testing import member_client
from faculty.models import Department
from leadership.models import Leader, Office, Tenure

from .cache import SafeRedisCache
from .cloudinary_storage import CloudinaryStorage

URL = "cloudinary://123456:s3cret@bassa-test"


@override_settings(CLOUDINARY_URL=URL)
class CloudinaryStorageTests(SimpleTestCase):
    def test_pictures_come_from_cloudinary_made_small(self):
        storage = CloudinaryStorage()
        self.assertEqual(
            storage.url("publications/images/2027/01/a b.jpg"),
            "https://res.cloudinary.com/bassa-test/image/upload/c_limit,f_auto,q_auto,w_1600/v2/bassa/publications/images/2027/01/a%20b",
        )
        self.assertIn("w_400/", storage.url("profiles/avatars/me.png"))
        self.assertEqual(storage.url("v/a.mp4"), "https://res.cloudinary.com/bassa-test/video/upload/v2/bassa/v/a.mp4")

    def test_documents_and_private_files_have_no_cloudinary_address(self):
        self.assertEqual(CloudinaryStorage().url("constitution/c.pdf"), "/media/constitution/c.pdf")
        self.assertEqual(CloudinaryStorage(private=True).url("feedback/proof.jpg"), "/media/feedback/proof.jpg")

    def test_every_upload_gets_its_own_name_that_fits(self):
        storage = CloudinaryStorage()
        names = {storage.get_available_name("publications/images/2027/01/photo.JPG", 100) for _ in range(20)}
        self.assertEqual(len(names), 20)
        long = storage.get_available_name(f"publications/images/2027/01/{'x' * 200}.webp", 100)
        self.assertLessEqual(len(long), 100)
        self.assertTrue(long.startswith("publications/images/2027/01/x") and long.endswith(".webp"))

    @mock.patch("cloudinary.uploader.destroy")
    @mock.patch("cloudinary.uploader.upload")
    def test_private_files_are_sent_closed(self, upload, destroy):
        storage = CloudinaryStorage(private=True)
        name = storage.save("elections/receipts/pay.png", ContentFile(b"x"))
        sent = upload.call_args.kwargs
        self.assertEqual((sent["type"], sent["resource_type"], sent["public_id"]), ("authenticated", "raw", f"bassa/{name}"))
        storage.delete(name)
        self.assertEqual(destroy.call_args.kwargs["public_id"], f"bassa/{name}")
        CloudinaryStorage().save("a/b.png", ContentFile(b"x"))
        self.assertEqual((upload.call_args.kwargs["type"], upload.call_args.kwargs["resource_type"]), ("upload", "image"))


class PrivateFileAccessTests(TestCase):
    def test_access_is_checked_before_cloudinary_is_asked(self):
        closed = {
            "default": {"BACKEND": "config.cloudinary_storage.CloudinaryStorage"},
            "private_media": {"BACKEND": "config.cloudinary_storage.CloudinaryStorage", "OPTIONS": {"private": True}},
            "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
        }
        boss = get_user_model().objects.create_superuser("boss", "boss@x.ng", "pw-123456!")
        admin = APIClient()
        admin.force_login(boss)
        path = "/media/feedback/proof.png"
        with override_settings(CLOUDINARY_URL=URL, STORAGES=closed), mock.patch("urllib.request.urlopen") as ask:
            self.assertEqual(APIClient().get(path).status_code, 403)
            self.assertEqual(member_client().get(path).status_code, 403)
            ask.assert_not_called()
            ask.return_value.__enter__.return_value.read.return_value = b"evidence"
            res = admin.get(path)
            self.assertEqual((res.status_code, b"".join(res)), (200, b"evidence"))
            self.assertEqual(res["Cache-Control"], "private, no-store")
            self.assertEqual(APIClient().get("/media/leaders/a.jpg").status_code, 302)
            ask.side_effect = urllib.error.HTTPError(path, 404, "gone", {}, io.BytesIO())
            self.assertEqual(admin.get(path).status_code, 404)


class RedisAwayTests(SimpleTestCase):
    def test_the_site_carries_on_in_memory_and_does_not_keep_asking(self):
        store = SafeRedisCache("redis://127.0.0.1:1/0", {})
        with mock.patch.object(store._redis, "set", side_effect=RedisConnectionError) as ask:
            store.set("a", 1, 30)
            store.set("b", 2, 30)
            self.assertEqual(ask.call_count, 1)
        self.assertEqual((store.get("a"), store.incr("a"), store.get_many(["a", "b"])), (1, 2, {"a": 2, "b": 2}))
        with self.assertRaises(ValueError):
            store.incr("missing")


@override_settings(ANSWER_CACHE_SECONDS=300)
class RememberedAnswerTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def test_answers_are_kept_until_something_changes(self):
        with self.captureOnCommitCallbacks(execute=True):
            department = Department.objects.create(name="Physics", slug="physics")
        client = APIClient()
        first = client.get("/api/departments/").json()
        with self.assertNumQueries(0):
            self.assertEqual(client.get("/api/departments/").json(), first)
        with self.captureOnCommitCallbacks(execute=True):
            department.name = "Applied Physics"
            department.save()
        self.assertIn("Applied Physics", client.get("/api/departments/").content.decode())

    def test_a_kept_answer_never_gives_contacts_or_closed_pages_to_visitors(self):
        office = Office.objects.create(name="President", slug="president")
        leader = Leader.objects.create(full_name="Ada Obi", phone="08099999999", whatsapp="08088888888")
        Tenure.objects.create(office=office, leader=leader, session_label="26/27", start_date=date(2026, 10, 1))
        member = member_client()
        self.assertIn("08099999999", member.get("/api/leadership/current/").content.decode())
        self.assertNotIn("08099999999", APIClient().get("/api/leadership/current/").content.decode())
        self.assertEqual(member.get("/api/staff/").status_code, 200)
        self.assertEqual(APIClient().get("/api/staff/").status_code, 403)


class WrongKeyTests(TestCase):
    """A wrong key must not break the site's pictures."""

    def start(self, folder, error=None):
        from pathlib import Path

        from django.core.management import call_command

        note = Path(folder) / "problem.txt"
        note.write_text("old")
        with override_settings(CLOUDINARY_URL=URL, CLOUDINARY_PROBLEM_FILE=note, MEDIA_ROOT=folder), mock.patch(
            "cloudinary.uploader.upload", side_effect=error
        ), mock.patch("cloudinary.uploader.destroy"), mock.patch("urllib.request.urlopen") as web:
            web.return_value.__enter__.return_value.read.return_value = b"%PDF-1.4 check"
            call_command("bootstrap_production", stdout=io.StringIO(), stderr=io.StringIO())
        return note.read_text(encoding="utf-8") if note.exists() else None

    def test_start_up_notes_a_refused_key_and_forgets_it_once_fixed(self):
        import tempfile

        from cloudinary.exceptions import AuthorizationRequired

        with tempfile.TemporaryDirectory() as folder:
            self.assertIn("API secret is wrong", self.start(folder, AuthorizationRequired("Invalid Signature abc")))
            self.assertIsNone(self.start(folder))

    def test_the_super_admin_reads_what_is_connected_without_any_secret(self):
        boss = get_user_model().objects.create_superuser("boss", "boss@x.ng", "pw-123456!")
        client = APIClient()
        client.force_login(boss)
        self.assertEqual(member_client().get("/api/control/connections/").status_code, 403)
        with override_settings(CLOUDINARY_URL=URL), mock.patch("cloudinary.uploader.upload", side_effect=OSError("bad s3cret1 at 123456")):
            body = client.get("/api/control/connections/").content.decode()
        self.assertIn("Photos", body)
        self.assertNotIn("123456", body)

    def test_the_constitution_comes_back_after_the_disk_is_wiped(self):
        import tempfile
        from pathlib import Path

        from django.core.management import call_command

        with tempfile.TemporaryDirectory() as folder, override_settings(MEDIA_ROOT=folder):
            pdf = Path(folder) / "constitution" / "BASSA_Constitution.pdf"
            for _ in range(2):
                call_command("bootstrap_production", stdout=io.StringIO(), stderr=io.StringIO())
                self.assertTrue(pdf.exists())
                pdf.unlink()
