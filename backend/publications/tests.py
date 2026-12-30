import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from audit.models import AuditLog

from .models import MediaKind, PublicPublication, PublisherType

# Valid 1x1 PNG bytes for ImageField upload tests
PNG_1X1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x03\x01\x01\x00\xc9\xfe\x92\xef\x00\x00\x00\x00IEND\xaeB`\x82"
)


class PublicationsApiTests(TestCase):
    def setUp(self):
        self.tmp_media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp_media, True)
        self.client = APIClient()
        User = get_user_model()
        self.student = User.objects.create_user("student1", "student1@example.com", "pw-123456!")
        mod_group = Group.objects.create(name="Moderator")
        self.moderator = User.objects.create_user("mod1", "mod1@example.com", "pw-123456!", is_staff=True)
        self.moderator.groups.add(mod_group)
        self.admin = User.objects.create_superuser("super1", "super1@example.com", "pw-123456!")

    def test_upload_is_strictly_superuser_only(self):
        with override_settings(MEDIA_ROOT=self.tmp_media):
            payload = {
                "title": "Faculty Cultural Day Flyer",
                "publisher_type": PublisherType.ASSOCIATION,
                "publisher_name": "BASSA Socials",
                "media_kind": MediaKind.IMAGE,
                "image": SimpleUploadedFile("flyer.png", PNG_1X1, content_type="image/png"),
            }
            # Anonymous blocked
            self.assertEqual(self.client.post("/api/publications/upload/", payload, format="multipart").status_code, 403)

            # Student blocked
            self.client.force_login(self.student)
            payload["image"] = SimpleUploadedFile("flyer.png", PNG_1X1, content_type="image/png")
            self.assertEqual(self.client.post("/api/publications/upload/", payload, format="multipart").status_code, 403)

            # Staff moderator (not superuser) blocked
            self.client.force_login(self.moderator)
            payload["image"] = SimpleUploadedFile("flyer.png", PNG_1X1, content_type="image/png")
            self.assertEqual(self.client.post("/api/publications/upload/", payload, format="multipart").status_code, 403)

            # Software admin (superuser) succeeds
            self.client.force_login(self.admin)
            payload["image"] = SimpleUploadedFile("flyer.png", PNG_1X1, content_type="image/png")
            res = self.client.post("/api/publications/upload/", payload, format="multipart")
            self.assertEqual(res.status_code, 201)
            data = res.json()
            self.assertEqual(data["title"], "Faculty Cultural Day Flyer")
            self.assertIsNotNone(data["image_url"])
            self.assertTrue(AuditLog.objects.filter(action="PUBLICATION_UPLOADED").exists())

    def test_upload_supports_video_and_rejects_missing_media(self):
        with override_settings(MEDIA_ROOT=self.tmp_media):
            self.client.force_login(self.admin)
            bad = self.client.post(
                "/api/publications/upload/",
                {
                    "title": "Missing Video",
                    "publisher_type": PublisherType.BRAND,
                    "publisher_name": "Campus Brand",
                    "media_kind": MediaKind.VIDEO,
                },
                format="multipart",
            )
            self.assertEqual(bad.status_code, 400)

            good = self.client.post(
                "/api/publications/upload/",
                {
                    "title": "Orientation Promo Video",
                    "publisher_type": PublisherType.SCHOOL,
                    "publisher_name": "UAT Media",
                    "media_kind": MediaKind.VIDEO,
                    "video": SimpleUploadedFile("promo.mp4", b"\x00\x00\x00\x18ftypmp42", content_type="video/mp4"),
                },
                format="multipart",
            )
            self.assertEqual(good.status_code, 201)
            self.assertEqual(good.json()["media_kind"], MediaKind.VIDEO)
            self.assertIsNotNone(good.json()["video_url"])

    def test_public_list_filtering_notifications_and_sse_stream(self):
        pub1 = PublicPublication.objects.create(
            title="School Fee Circular",
            publisher_type=PublisherType.SCHOOL,
            publisher_name="Bursary",
            media_kind=MediaKind.IMAGE,
        )
        pub2 = PublicPublication.objects.create(
            title="Tech Club Hackathon",
            publisher_type=PublisherType.ORGANISATION,
            publisher_name="CS Club",
            media_kind=MediaKind.IMAGE,
        )
        PublicPublication.objects.create(
            title="Draft Hidden",
            publisher_type=PublisherType.BRAND,
            publisher_name="Hidden",
            media_kind=MediaKind.IMAGE,
            is_published=False,
        )

        # List & filter
        all_res = self.client.get("/api/publications/").json()
        self.assertEqual(len(all_res["results"]), 2)
        self.assertEqual(all_res["latest_id"], pub2.id)

        filtered = self.client.get("/api/publications/?type=ORGANISATION&q=Hackathon").json()
        self.assertEqual([item["title"] for item in filtered["results"]], ["Tech Club Hackathon"])

        # Notifications since_id
        notif = self.client.get(f"/api/publications/notifications/?since_id={pub1.id}").json()
        self.assertEqual([item["id"] for item in notif["items"]], [pub2.id])

        # SSE stream (?once=1)
        sse = self.client.get(f"/api/publications/stream/?once=1&since_id={pub1.id}")
        self.assertEqual(sse.status_code, 200)
        self.assertTrue(sse["Content-Type"].startswith("text/event-stream"))
        body = b"".join(sse.streaming_content).decode("utf-8")
        self.assertIn("event: publication", body)
        self.assertIn("Tech Club Hackathon", body)

        rt = self.client.get(f"/api/realtime/stream/?once=1&since_pub_id={pub1.id}")
        self.assertEqual(rt.status_code, 200)
        self.assertTrue(rt["Content-Type"].startswith("text/event-stream"))
        rt_body = b"".join(rt.streaming_content).decode("utf-8")
        self.assertIn("event: ready", rt_body)
        self.assertIn("event: publication", rt_body)
        self.assertIn("Tech Club Hackathon", rt_body)

    def test_django_admin_is_superuser_only(self):
        self.client.force_login(self.moderator)
        self.assertEqual(self.client.get("/admin/publications/publicpublication/").status_code, 403)
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get("/admin/publications/publicpublication/").status_code, 200)
