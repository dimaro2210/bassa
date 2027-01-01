from datetime import timedelta
from io import StringIO

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from accounts.testing import member_client
from audit.models import AuditLog

from . import services
from .models import ContentStatus, Guide, GuideStep, GuideVerification, HelpfulVote

GIF = b"GIF89a\x01\x00\x01\x00\x00\x00\x00;"


def make_user(username, *groups, **extra):
    user = get_user_model().objects.create_user(username, f"{username}@example.com", "pw-123456!", **extra)
    for name in groups:
        user.groups.add(Group.objects.get_or_create(name=name)[0])
    return user


class WorkflowTests(TestCase):
    def setUp(self):
        self.editor = make_user("ed", "Editor", is_staff=True)
        self.mod = make_user("mod", "Moderator", is_staff=True)
        self.guide = Guide.objects.create(title="Register Courses", summary="s", category="REGISTRATION", owner=self.editor)
        GuideStep.objects.create(guide=self.guide, order=1, title="Sign in", body="Go to the portal.")

    def test_editor_can_submit_but_not_publish(self):
        services.transition(self.guide, ContentStatus.IN_REVIEW, self.editor)
        with self.assertRaises(services.WorkflowError):
            services.transition(self.guide, ContentStatus.PUBLISHED, self.editor)

    def test_illegal_jump_from_draft_to_published(self):
        with self.assertRaises(services.WorkflowError):
            services.transition(self.guide, ContentStatus.PUBLISHED, self.mod)

    def test_publish_needs_recent_verification(self):
        services.transition(self.guide, ContentStatus.IN_REVIEW, self.editor)
        with self.assertRaisesRegex(services.WorkflowError, "Verify"):
            services.transition(self.guide, ContentStatus.PUBLISHED, self.mod)
        Guide.objects.filter(pk=self.guide.pk).update(last_verified_at=timezone.now() - timedelta(days=31))
        with self.assertRaisesRegex(services.WorkflowError, "Verify"):
            services.transition(self.guide, ContentStatus.PUBLISHED, self.mod)

    def test_publish_needs_an_owner(self):
        services.mark_verified(self.guide, self.mod)
        Guide.objects.filter(pk=self.guide.pk).update(owner=None, status=ContentStatus.IN_REVIEW)
        with self.assertRaisesRegex(services.WorkflowError, "owner"):
            services.transition(self.guide, ContentStatus.PUBLISHED, self.mod)

    @override_settings(MEDIA_ROOT="test-media-guides")
    def test_publish_needs_alt_text_on_screenshots(self):
        GuideStep.objects.create(
            guide=self.guide, order=2, title="Shot", body="b", screenshot=SimpleUploadedFile("s.gif", GIF, "image/gif")
        )
        services.mark_verified(self.guide, self.editor)
        services.transition(self.guide, ContentStatus.IN_REVIEW, self.editor)
        with self.assertRaisesRegex(services.WorkflowError, "alt text"):
            services.transition(self.guide, ContentStatus.PUBLISHED, self.mod)

    def test_full_happy_path_is_audited(self):
        services.mark_verified(self.guide, self.editor)  # the owner may verify
        services.transition(self.guide, ContentStatus.IN_REVIEW, self.editor)
        guide = services.transition(self.guide, ContentStatus.PUBLISHED, self.mod)
        self.assertEqual(guide.status, ContentStatus.PUBLISHED)
        self.assertIsNotNone(guide.published_at)
        actions = list(AuditLog.objects.order_by("created_at").values_list("action", flat=True))
        self.assertEqual(actions, ["GUIDE_VERIFIED", "GUIDE_STATUS_CHANGED", "GUIDE_STATUS_CHANGED"])

    def test_only_owner_or_moderator_can_verify(self):
        stranger = make_user("x", "Editor", is_staff=True)
        with self.assertRaises(services.WorkflowError):
            services.mark_verified(self.guide, stranger)
        self.assertFalse(GuideVerification.objects.exists())

    @classmethod
    def tearDownClass(cls):
        import shutil

        shutil.rmtree("test-media-guides", ignore_errors=True)
        super().tearDownClass()


class GuidesApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_guides", stdout=StringIO())
        Guide.objects.create(title="Secret Draft", summary="s", category="FEES")

    def setUp(self):
        cache.clear()
        self.client = member_client()

    def test_list_shows_only_published_with_stale_flag(self):
        guides = self.client.get("/api/guides/").json()["guides"]
        titles = {g["title"] for g in guides}
        self.assertEqual(len(guides), 4)
        self.assertNotIn("Secret Draft", titles)
        stale = {g["title"]: g["is_stale"] for g in guides}
        self.assertTrue(stale["Check Your Semester Results"])
        self.assertFalse(stale["Register Your Courses"])

    def test_filter_and_search(self):
        fees = self.client.get("/api/guides/?category=FEES").json()["guides"]
        self.assertEqual([g["title"] for g in fees], ["Pay School Fees on the Portal"])
        hits = self.client.get("/api/guides/?q=adviser").json()["guides"]
        self.assertEqual([g["title"] for g in hits], ["Register Your Courses"])
        self.assertEqual(hits[0]["step_count"], 5)

    def test_detail_has_steps_and_drafts_are_hidden(self):
        data = self.client.get("/api/guides/register-your-courses/").json()
        self.assertEqual(len(data["steps"]), 5)
        self.assertFalse(data["already_voted"])
        self.assertEqual(self.client.get("/api/guides/secret-draft/").status_code, 404)

    def test_vote_once_per_session(self):
        url = "/api/guides/register-your-courses/vote/"
        self.assertEqual(self.client.post(url, {"helpful": True}, format="json").status_code, 201)
        self.assertEqual(self.client.post(url, {"helpful": False}, format="json").status_code, 409)
        self.assertEqual(HelpfulVote.objects.count(), 1)
        self.assertTrue(self.client.get("/api/guides/register-your-courses/").json()["already_voted"])

    def test_site_search_skips_guides_older_than_180_days(self):
        Guide.objects.filter(slug="check-your-semester-results").update(last_verified_at=timezone.now() - timedelta(days=181))
        found = [g["title"] for g in self.client.get("/api/search/?q=results").json()["guides"]]
        self.assertNotIn("Check Your Semester Results", found)
        self.assertIn("Register Your Courses", [g["title"] for g in self.client.get("/api/search/?q=register").json()["guides"]])


class GuideAdminTests(TestCase):
    def setUp(self):
        self.editor = make_user("ed", "Editor", is_staff=True)
        self.other_staff = make_user("staff", is_staff=True)
        self.guide = Guide.objects.create(title="G", summary="s", category="FEES", status=ContentStatus.IN_REVIEW, owner=self.editor)

    def test_staff_without_role_cannot_open_guides(self):
        self.client.force_login(self.other_staff)
        self.assertEqual(self.client.get("/django-admin/guides/guide/").status_code, 403)

    def test_editor_cannot_edit_guide_in_review(self):
        self.client.force_login(self.editor)
        response = self.client.get(f"/django-admin/guides/guide/{self.guide.pk}/change/")
        self.assertEqual(response.status_code, 200)
        self.assertNotContains(response, 'name="_save"')  # view only


class StaleJobTests(TestCase):
    def test_owner_is_emailed_once(self):
        owner = make_user("own", "Editor")
        Guide.objects.create(
            title="Old", summary="s", category="FEES", owner=owner, status=ContentStatus.PUBLISHED,
            last_verified_at=timezone.now() - timedelta(days=91),
        )
        self.assertEqual(services.notify_stale_owners(), 1)
        self.assertEqual(mail.outbox[0].to, ["own@example.com"])
        self.assertEqual(services.notify_stale_owners(), 0)

    def test_verifying_resets_the_reminder(self):
        mod = make_user("mod", "Moderator")
        guide = Guide.objects.create(
            title="Old", summary="s", category="FEES", status=ContentStatus.PUBLISHED,
            last_verified_at=timezone.now() - timedelta(days=91), stale_notified_at=timezone.now(),
        )
        services.mark_verified(guide, mod)
        guide.refresh_from_db()
        self.assertIsNone(guide.stale_notified_at)
        self.assertFalse(guide.is_stale)
