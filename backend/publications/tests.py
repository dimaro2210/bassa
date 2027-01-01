import shutil
import tempfile
from io import BytesIO
from pathlib import Path

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.cache import cache
from django.test import TestCase, override_settings
from PIL import Image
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
        cache.clear()
        self.tmp_media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp_media, True)
        self.client = APIClient()
        User = get_user_model()
        self.student = User.objects.create_user("student1", "student1@example.com", "pw-123456!")
        creative_group = Group.objects.get_or_create(name="Creative Admin")[0]
        self.manager = User.objects.create_user("mod1", "mod1@example.com", "pw-123456!")
        self.manager.groups.add(creative_group)
        self.admin = User.objects.create_superuser("super1", "super1@example.com", "pw-123456!")

    def post(self, user=None, **fields):
        client = APIClient()
        if user:
            client.force_login(user)
        with override_settings(MEDIA_ROOT=self.tmp_media):
            return client.post("/api/publications/upload/", fields, format="multipart")

    def test_students_post_freely_but_only_under_their_own_name(self):
        self.assertEqual(self.post(summary="Hello").status_code, 403)
        res = self.post(
            self.student, summary="Selling jollof at the car park\nN1,500 a plate", publisher_type=PublisherType.BRAND,
            publisher_name="Office of the Dean", is_pinned="true",
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual((data["publisher_name"], data["is_pinned"], data["is_official"]), ("BASSA member", False, False))
        self.assertEqual((data["title"], data["auto_title"]), ("Selling jollof at the car park", True))
        self.assertNotIn("student1", res.content.decode())
        self.assertEqual(self.post(self.student, summary="  ").status_code, 400)

    def test_official_information_needs_a_content_manager(self):
        fields = {"title": "Exam timetable", "publisher_name": "Dean's Office", "summary": "Out now."}
        for kind in (PublisherType.SCHOOL, PublisherType.ASSOCIATION, PublisherType.ORGANISATION):
            self.assertEqual(self.post(self.student, publisher_type=kind, **fields).status_code, 400)
            res = self.post(self.manager, publisher_type=kind, **fields)
            self.assertEqual((res.status_code, res.json()["publisher_name"]), (201, "Dean's Office"))
        self.assertEqual(self.post(self.admin, publisher_type=PublisherType.SCHOOL, summary="No title").status_code, 400)
        self.assertTrue(AuditLog.objects.filter(action="PUBLICATION_UPLOADED").exists())

    def test_only_official_posts_send_notifications(self):
        self.post(self.student, summary="Just a thought")
        self.assertEqual(self.client.get("/api/publications/notifications/").json()["items"], [])
        self.post(self.admin, publisher_type=PublisherType.SCHOOL, title="Notice", publisher_name="UAT")
        items = self.client.get("/api/publications/notifications/").json()["items"]
        self.assertEqual([i["title"] for i in items], ["Notice"])

    def test_photos_lose_their_location_and_shrink(self):
        photo = BytesIO()
        exif = Image.Exif()
        exif[0x8825] = {1: "N", 2: (6.0, 27.0, 0.0)}
        Image.new("RGB", (3000, 1500), "green").save(photo, "JPEG", exif=exif)
        res = self.post(self.student, image=SimpleUploadedFile("me.jpg", photo.getvalue(), content_type="image/jpeg"))
        self.assertEqual((res.status_code, res.json()["media_kind"]), (201, MediaKind.IMAGE))
        with override_settings(MEDIA_ROOT=self.tmp_media):
            stored = PublicPublication.objects.get().image
            with stored.open() as f, Image.open(f) as image:
                self.assertEqual(image.size, (1600, 800))
                self.assertFalse(image.getexif())

    def test_a_post_holds_several_photos_and_removes_them_all(self):
        photos = [SimpleUploadedFile(f"{n}.png", PNG_1X1, content_type="image/png") for n in range(6)]
        made = self.post(self.student, image=photos, grid=5).json()
        self.assertEqual((len(made["images"]), made["grid"], made["images"][0]), (6, 5, made["image_url"]))
        listed = self.client.get("/api/publications/").json()["results"][0]
        self.assertEqual(listed["images"], made["images"])
        post = PublicPublication.objects.get()
        files = [Path(self.tmp_media) / f.name for f in (post.image, *(p.image for p in post.photos.all()))]
        self.assertEqual([f.exists() for f in files], [True] * 6)
        client = APIClient()
        client.force_login(self.student)
        with override_settings(MEDIA_ROOT=self.tmp_media), self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(client.delete(f"/api/publications/posts/{made['slug']}/").status_code, 204)
        self.assertEqual([f.exists() for f in files], [False] * 6)

    def test_bad_photo_sets_are_refused_with_a_plain_reason(self):
        def photos(n):
            return [SimpleUploadedFile(f"{i}.png", PNG_1X1, content_type="image/png") for i in range(n)]

        self.assertEqual(self.post(self.student, image=photos(11)).json()["image"], ["Add up to 10 photos."])
        fake = SimpleUploadedFile("x.png", b"<html>", content_type="image/png")
        self.assertTrue(self.post(self.student, image=[*photos(1), fake]).json()["image"][0].startswith("Photo 2:"))
        for grid in (1, 7):
            self.assertEqual(self.post(self.student, image=photos(2), grid=grid).status_code, 400)
        self.assertEqual(PublicPublication.objects.count(), 0)

    def test_posts_are_words_and_photos_only(self):
        video = SimpleUploadedFile("promo.mp4", b"\x00\x00\x00\x18ftypmp42", content_type="video/mp4")
        for who in (self.student, self.manager):
            self.assertEqual(self.post(who, summary="Look", video=video).status_code, 400)
            video.seek(0)
            self.assertEqual(self.post(who, summary="Look", image=video).status_code, 400)
            video.seek(0)
        self.assertEqual(self.post(self.student, summary="Just words").json()["media_kind"], MediaKind.TEXT)

    def test_authors_delete_their_own_and_content_managers_manage_all(self):
        slug = self.post(self.student, summary="Mine", image=SimpleUploadedFile("a.png", PNG_1X1)).json()["slug"]
        stored = Path(self.tmp_media) / PublicPublication.objects.get().image.name
        self.assertTrue(stored.exists())
        url = f"/api/publications/posts/{slug}/"
        other = get_user_model().objects.create_user("student2", "s2@example.com", "pw-123456!")
        client = APIClient()
        self.assertEqual(client.delete(url).status_code, 403)
        client.force_login(other)
        self.assertEqual(client.delete(url).status_code, 403)
        client.force_login(self.student)
        self.assertEqual(client.patch(url, {"is_pinned": True}, format="json").status_code, 403)

        client.force_login(self.manager)
        self.assertTrue(client.patch(url, {"is_pinned": True}, format="json").json()["is_pinned"])
        self.assertEqual(client.patch(url, {"is_published": False}, format="json").status_code, 200)
        self.assertEqual(APIClient().get(url).status_code, 404)
        self.assertEqual(len(client.get("/api/publications/?view=hidden").json()["results"]), 1)
        self.assertEqual(client.patch(url, {"is_published": True}, format="json").status_code, 200)

        client.force_login(self.student)
        self.assertEqual(client.get("/api/publications/?view=hidden").json()["results"], [])
        with override_settings(MEDIA_ROOT=self.tmp_media), self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(client.delete(url).status_code, 204)
        self.assertFalse(stored.exists())

    def test_the_feed_grows_as_you_scroll_and_has_private_views(self):
        for n in range(20):
            PublicPublication.objects.create(title=f"Post {n}", publisher_name="A", publisher_type="STUDENT")
        first = self.client.get("/api/publications/").json()
        self.assertEqual((len(first["results"]), first["has_more"]), (15, True))
        with self.assertNumQueries(6):
            both = self.client.get("/api/publications/?limit=30").json()
        self.assertEqual((len(both["results"]), both["has_more"]), (20, False))
        self.post(self.student, summary="Mine")
        self.assertEqual(self.client.get("/api/publications/?view=mine").json()["results"], [])
        self.client.force_login(self.student)
        self.assertEqual(len(self.client.get("/api/publications/?view=mine").json()["results"]), 1)
        self.assertEqual(self.client.get("/api/publications/?view=saved").json()["results"], [])
        self.assertEqual(self.client.get("/api/publications/?type=OFFICIAL").json()["results"], [])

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
        self.client.force_login(self.manager)
        self.assertEqual(self.client.get("/django-admin/publications/publicpublication/").status_code, 302)
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get("/django-admin/publications/publicpublication/").status_code, 200)

    def test_each_publication_has_its_own_page(self):
        # "Upload" is also the name of another address in this API.
        first = PublicPublication.objects.create(title="Upload", publisher_name="BASSA", summary="Full text.")
        other = PublicPublication.objects.create(title="Picnic", publisher_name="BASSA")
        hidden = PublicPublication.objects.create(title="Draft", publisher_name="BASSA", is_published=False)
        data = self.client.get(f"/api/publications/posts/{first.slug}/").json()
        self.assertEqual((data["title"], data["summary"]), ("Upload", "Full text."))
        self.assertEqual([item["id"] for item in data["more"]], [other.id])
        self.assertEqual(self.client.get(f"/api/publications/posts/{hidden.slug}/").status_code, 404)
        self.assertEqual(self.client.get("/api/publications/posts/nope/").status_code, 404)
