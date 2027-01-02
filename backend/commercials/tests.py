import shutil
import tempfile
from datetime import timedelta
from pathlib import Path

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Membership, StudentProfile
from accounts.roles import ALERT_ADMIN, CREATIVE_ADMIN
from publications.tests import PNG_1X1
from publications.tests_videos import mp4

from .models import Commercial

MANAGE = "/api/control/creative/commercials/"


class CommercialTests(TestCase):
    def setUp(self):
        cache.clear()
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder, True)
        setting = override_settings(MEDIA_ROOT=folder)
        setting.enable()
        self.addCleanup(setting.disable)
        self.media = Path(folder)
        self.admin = self.as_user(self.user("creative", CREATIVE_ADMIN))

    def user(self, name, group=None):
        user = get_user_model().objects.create_user(name, f"{name}@example.com", "x")
        if group:
            user.groups.add(Group.objects.get_or_create(name=group)[0])
        return user

    def as_user(self, user=None):
        client = APIClient()
        if user:
            client.force_login(user)
        return client

    def make(self, **fields):
        return self.admin.post(MANAGE, {"title": "Dinner night", **fields}, format="multipart")

    def shown(self, user=None):
        return [c["title"] for c in self.as_user(user).get("/api/commercials/now/").json()]

    def files(self):
        return [p for p in self.media.rglob("*") if p.is_file()]

    def test_made_by_a_creative_admin_and_seen_by_all(self):
        made = self.make(text="Buy a ticket", image=SimpleUploadedFile("a.png", PNG_1X1), button="Get one", link="/market")
        self.assertEqual(made.status_code, 201, made.content)
        seen = self.as_user().get("/api/commercials/now/").json()[0]
        self.assertEqual((seen["title"], seen["button"], seen["link"], seen["often"]), ("Dinner night", "Get one", "/market", "ONCE"))
        self.assertTrue(seen["image_url"])
        self.assertNotIn("views", seen)
        for user in (self.user("alert", ALERT_ADMIN), self.user("student"), None):
            self.assertEqual(self.as_user(user).post(MANAGE, {"title": "No"}).status_code, 403)

    def test_when_and_to_whom(self):
        now = timezone.now()
        bassa, guest = self.user("bassa"), self.user("guest")
        StudentProfile.objects.create(user=bassa, matric_number="UAT/1")
        Membership.objects.create(user=guest)
        for title, fields in {
            "all": {}, "members": {"audience": "BASSA"}, "others": {"audience": "NON_BASSA"}, "off": {"is_on": False},
            "later": {"starts_at": now + timedelta(days=1)}, "over": {"starts_at": now - timedelta(days=2), "ends_at": now - timedelta(days=1)},
        }.items():
            Commercial.objects.create(title=title, **{"starts_at": now - timedelta(hours=1), **fields})
        self.assertEqual(set(self.shown(bassa)), {"all", "members"})
        self.assertEqual(set(self.shown(guest)), {"all", "others"})
        self.assertEqual(self.shown(), ["all"])

    def test_numbers(self):
        pk = self.make().json()["id"]
        for what in ("view", "view", "tap"):
            self.assertEqual(self.as_user().post(f"/api/commercials/{pk}/count/", {"what": what}, format="json").status_code, 204)
        self.assertEqual(self.as_user().post(f"/api/commercials/{pk}/count/", {"what": "x"}, format="json").status_code, 400)
        row = self.admin.get(MANAGE).json()["results"][0]
        self.assertEqual((row["views"], row["taps"]), (2, 1))
        strict = APIClient(enforce_csrf_checks=True)
        self.assertEqual(strict.post(f"/api/commercials/{pk}/count/", {"what": "view"}, format="json").status_code, 403)

    def test_bad_ones_are_refused(self):
        for fields in (
            {"title": ""}, {"link": "javascript:alert(1)", "button": "Go"}, {"link": "//evil.example", "button": "Go"}, {"link": "http://x.y", "button": "Go"},
            {"button": "Go"}, {"link": "/voting"}, {"starts_at": "2027-02-02T10:00", "ends_at": "2027-02-01T10:00"},
            {"image": SimpleUploadedFile("a.svg", b"<svg/>")}, {"video": SimpleUploadedFile("v.mp4", mp4(90))},
        ):
            self.assertEqual(self.make(**fields).status_code, 400, fields)
        self.assertEqual(Commercial.objects.count(), 0)

    def test_change_and_delete_take_old_files_away(self):
        pk = self.make(image=SimpleUploadedFile("a.png", PNG_1X1), video=SimpleUploadedFile("v.mp4", mp4())).json()["id"]
        self.assertEqual(len(self.files()), 2)
        url = f"{MANAGE}{pk}/"
        self.assertEqual(self.admin.patch(url, {"is_on": False}, format="json").json()["is_on"], False)
        self.assertEqual(len(self.files()), 2)
        changed = self.admin.patch(url, {"image": SimpleUploadedFile("b.png", PNG_1X1), "remove_media": "1"}, format="multipart").json()
        self.assertEqual((bool(changed["image_url"]), changed["video_url"], len(self.files())), (True, None, 1))
        self.assertEqual(self.admin.delete(url).status_code, 204)
        self.assertEqual(self.files(), [])
