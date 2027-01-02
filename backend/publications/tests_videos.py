import io
import json
import shutil
import struct
import tempfile
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from .models import PublicPublication
from .services import remove_old_videos
from .tests import PNG_1X1


def box(kind: bytes, *parts: bytes) -> bytes:
    body = b"".join(parts)
    return struct.pack(">I4s", len(body) + 8, kind) + body


def mp4(seconds=12, extra=b"", pictures=True) -> bytes:
    head = box(b"mvhd", bytes(12), struct.pack(">II", 1000, int(seconds * 1000)), bytes(80))
    track = box(b"trak", box(b"mdia", box(b"minf", box(b"vmhd" if pictures else b"smhd", bytes(12)))))
    return box(b"ftyp", b"isom", bytes(4)) + box(b"mdat", bytes(64)) + box(b"moov", head, track, extra)


class VideoTests(TestCase):
    def setUp(self):
        cache.clear()
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, True)
        setting = override_settings(MEDIA_ROOT=self.media)
        setting.enable()
        self.addCleanup(setting.disable)
        User = get_user_model()
        self.ada = User.objects.create_user("ada", "ada@example.com", "x", first_name="Ada", last_name="Obi")
        self.admin = User.objects.create_superuser("boss", "boss@example.com", "x")

    def post(self, user, data=None, name="v.mp4", cover=True, **fields):
        client = APIClient()
        if user:
            client.force_login(user)
        files = {"video": SimpleUploadedFile(name, mp4() if data is None else data, content_type="video/mp4")}
        if cover:
            files["image"] = SimpleUploadedFile("cover.png", PNG_1X1, content_type="image/png")
        with self.captureOnCommitCallbacks(execute=True):
            return client.post("/api/publications/upload/", {**files, **fields}, format="multipart")

    def test_a_student_posts_a_video(self):
        made = self.post(self.ada, summary="Lab day #science", location="Toru-Orua, Bayelsa State")
        self.assertEqual(made.status_code, 201, made.content)
        post = made.json()
        self.assertEqual((post["media_kind"], post["location"], len(post["images"])), ("VIDEO", "Toru-Orua, Bayelsa State", 1))
        self.assertTrue(post["video_url"].endswith(".mp4"))
        row = PublicPublication.objects.get()
        self.assertAlmostEqual(row.video_until, timezone.now() + timedelta(days=30), delta=timedelta(minutes=1))
        self.assertEqual(APIClient().get("/api/publications/").json()["results"][0]["id"], row.pk)
        self.assertEqual(self.post(self.ada, cover=False).status_code, 201)
        self.assertEqual(self.post(None).status_code, 403)

    def test_official_videos_stay(self):
        made = self.post(self.admin, title="Welcome", publisher_type="ASSOCIATION", publisher_name="BASSA")
        self.assertEqual(made.status_code, 201, made.content)
        self.assertIsNone(made.json()["video_until"])

    def test_what_is_refused(self):
        long_file = mp4() + box(b"free", bytes(26 * 1024 * 1024))
        for name, data, words in (
            ("v.mp4", mp4(75), "up to 60 seconds"),
            ("v.mp4", mp4(extra=box(b"udta", box(b"\xa9xyz", b"+04.92+006.26/"))), "where it was filmed"),
            ("v.mp4", mp4(pictures=False), "could not read"),
            ("v.mp4", box(b"ftyp", b"isom") + b"<html>" * 20, "could not read"),
            ("v.mp4", b"\x00\x00\x00\x18ftypmp42", "could not read"),
            ("v.mp4", b"MZ" + bytes(50), "do not match"),
            ("v.mov", mp4(), "must be one of: MP4"),
            ("v.mp4", long_file, "25 MB or smaller"),
        ):
            answer = self.post(self.ada, data, name)
            self.assertEqual(answer.status_code, 400, words)
            self.assertIn(words, answer.json()["video"][0])
        self.assertEqual(PublicPublication.objects.count(), 0)

    def test_three_a_day(self):
        self.assertEqual([self.post(self.ada).status_code for _ in range(4)], [201, 201, 201, 429])
        PublicPublication.objects.update(created_at=timezone.now() - timedelta(days=2))
        self.assertEqual(self.post(self.ada).status_code, 201)
        self.assertEqual([self.post(self.admin).status_code for _ in range(4)], [201] * 4)

    def test_old_videos_go_with_their_files(self):
        self.post(self.ada)
        row = PublicPublication.objects.get()
        files = [Path(self.media) / f.name for f in (row.video, row.image)]
        self.assertEqual([f.exists() for f in files], [True, True])
        self.assertEqual(remove_old_videos(), 0)
        PublicPublication.objects.update(video_until=timezone.now() - timedelta(minutes=1))
        self.assertEqual(APIClient().get("/api/publications/").json()["results"], [])
        self.assertEqual(APIClient().get(f"/api/publications/posts/{row.slug}/").status_code, 404)
        self.assertEqual(remove_old_videos(), 1)
        self.assertEqual([f.exists() for f in files], [False, False])

    def test_edit_and_delete(self):
        slug = self.post(self.ada, summary="First", location="Yenagoa").json()["slug"]
        url = f"/api/publications/posts/{slug}/"
        client = APIClient()
        client.force_login(self.ada)
        changed = client.patch(url, {"summary": "Second", "location": ""}, format="json").json()
        self.assertEqual((changed["summary"], changed["location"], changed["media_kind"]), ("Second", "", "VIDEO"))
        self.assertEqual(client.patch(url, {"summary": ""}, format="json").status_code, 200)
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(client.delete(url).status_code, 204)
        self.assertEqual([p for p in Path(self.media).rglob("*") if p.is_file()], [])


class PlaceTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.client.force_login(get_user_model().objects.create_user("ada", "ada@example.com", "x"))

    def find(self, lat, lon, answer=None, client=None):
        asked = []

        def server(request, timeout):
            asked.append(request.full_url)
            if answer is None:
                raise OSError
            return io.BytesIO(json.dumps(answer).encode())

        with patch("urllib.request.urlopen", server):
            return (client or self.client).post("/api/publications/place/", {"lat": lat, "lon": lon}, format="json"), asked

    def test_only_a_rough_position_is_sent_and_a_name_comes_back(self):
        place = {"address": {"village": "Toru-Orua", "state": "Bayelsa State", "country": "Nigeria"}}
        response, asked = self.find(5.123456, 6.098765, place)
        self.assertEqual(response.json(), {"name": "Toru-Orua, Bayelsa State"})
        self.assertIn("lat=5.12&lon=6.1&", asked[0])
        response, asked = self.find(5.1201, 6.1011, place)
        self.assertEqual((response.status_code, asked), (200, []), "a place already known is not asked for again")

    def test_when_there_is_no_name_people_type_it(self):
        self.assertEqual(self.find(0, 0, {"error": "Unable to geocode"})[0].status_code, 404)
        cache.clear()
        self.assertEqual(self.find(5, 6)[0].status_code, 404)
        for bad in (None, "x", 91, float("1e999")):
            self.assertEqual(self.find(str(bad), 6)[0].status_code, 400)
        self.assertEqual(self.find(5, 6, client=APIClient())[0].status_code, 403)
