import re
from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from audit.models import AuditLog

from . import services
from .models import FeedbackSubmission, Status

ID_PATTERN = re.compile(r"^BASSA-[23456789A-HJ-NP-Z]{4}-[23456789A-HJ-NP-Z]{4}$")


class TrackingIdTests(TestCase):
    def test_format_and_alphabet(self):
        for _ in range(200):
            self.assertRegex(services.new_tracking_id(), ID_PATTERN)

    def test_gives_up_after_five_collisions(self):
        with mock.patch("feedback.services.FeedbackSubmission.objects.filter") as fake:
            fake.return_value.exists.return_value = True
            with self.assertRaises(services.TrackingIdError):
                services.new_tracking_id()
            self.assertEqual(fake.call_count, 5)

    def test_normalise_accepts_friendly_input(self):
        self.assertEqual(services.normalise_tracking_id("bassa 7k3m 9qx2"), "BASSA-7K3M-9QX2")
        self.assertEqual(services.normalise_tracking_id("7K3M-9QX2"), "BASSA-7K3M-9QX2")
        self.assertIsNone(services.normalise_tracking_id("BASSA-0000-1111"))  # 0 and 1 are never used
        self.assertIsNone(services.normalise_tracking_id("short"))


class SubmitApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def post(self, **data):
        body = {"category": "COMPLAINT", "message": "The lab is always locked at 4pm.", **data}
        return self.client.post("/api/feedback/", body, format="json")

    def test_anonymous_submission_stores_no_identity(self):
        user = get_user_model().objects.create_user("s", "s@example.com", "pw-123456!")
        self.client.force_login(user)
        response = self.post(is_anonymous=True, contact_name="Ada", contact_email="ada@example.com")
        self.assertEqual(response.status_code, 201)
        self.assertRegex(response.json()["tracking_id"], ID_PATTERN)
        saved = FeedbackSubmission.objects.get()
        self.assertEqual((saved.contact_name, saved.contact_email, saved.submitter), ("", "", None))

    def test_named_submission_keeps_contact(self):
        self.post(is_anonymous=False, contact_name="Ada", contact_email="ada@example.com")
        saved = FeedbackSubmission.objects.get()
        self.assertEqual(saved.contact_email, "ada@example.com")

    def test_deadline_follows_category_target(self):
        before = timezone.now()
        self.assertEqual(self.post(category="COMPLAINT").json()["target_hours"], 72)
        saved = FeedbackSubmission.objects.get()
        self.assertAlmostEqual((saved.response_due_by - before).total_seconds(), 72 * 3600, delta=60)
        self.assertEqual(self.post(category="IDEA").json()["target_hours"], 168)

    def test_validation_errors(self):
        self.assertEqual(self.post(message="too short").status_code, 400)
        self.assertEqual(self.post(category="NONSENSE").status_code, 400)
        self.assertEqual(self.post(contact_email="not-an-email", is_anonymous=False).status_code, 400)
        self.assertEqual(self.post(reference="<script>").status_code, 400)
        self.assertEqual(FeedbackSubmission.objects.count(), 0)

    def test_spam_trap_rejects_bots(self):
        self.assertEqual(self.post(website="http://spam.example").status_code, 400)

    def test_social_post_with_picture_publishes_to_blog_and_profile(self):
        from io import BytesIO
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile

        user = get_user_model().objects.create_user(
            "social-stu", "social@example.com", "pw-123456!", first_name="Chidi", last_name="Okoro"
        )
        self.client.force_login(user)

        buf = BytesIO()
        Image.new("RGB", (64, 48), color=(45, 140, 95)).save(buf, format="PNG")
        photo = SimpleUploadedFile("campus.png", buf.getvalue(), content_type="image/png")

        res = self.client.post(
            "/api/feedback/",
            {
                "category": "SUGGESTION",
                "title": "New water dispenser by Science Block",
                "message": "Students would benefit from a chilled water dispenser near Lab 2.",
                "is_anonymous": "false",
                "share_to_blog": "true",
                "image": photo,
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertTrue(data["shared_to_blog"])
        self.assertTrue(data["image_url"])
        self.assertTrue(data["blog_slug"])

        # Visible in Blog feed alongside other posts
        blog_data = self.client.get("/api/blog/").json()
        slugs = [p["slug"] for p in blog_data["results"]]
        self.assertIn(data["blog_slug"], slugs)

        # Visible on the user's own Profile summary
        prof = self.client.get("/api/auth/profile/").json()
        self.assertEqual(prof["summary"]["voice_count"], 1)
        self.assertEqual(prof["summary"]["blog_posts_count"], 1)
        self.assertEqual(prof["voice_posts"][0]["tracking_id"], data["tracking_id"])
        self.assertEqual(prof["blog_posts"][0]["slug"], data["blog_slug"])

    def test_requires_csrf_token(self):
        strict = APIClient(enforce_csrf_checks=True)
        response = strict.post("/api/feedback/", {"category": "IDEA", "message": "A long enough idea."}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_sixth_submission_in_an_hour_is_throttled(self):
        for _ in range(5):
            self.assertEqual(self.post().status_code, 201)
        self.assertEqual(self.post().status_code, 429)


class StatusApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.submission = services.submit("SUGGESTION", "Please add more benches outside.", is_anonymous=True)

    def check(self, tracking_id):
        return self.client.post("/api/feedback/status/", {"tracking_id": tracking_id}, format="json")

    def test_returns_only_public_fields(self):
        self.submission.public_response = "Benches are ordered."
        self.submission.status = Status.RESPONDED
        self.submission.save()
        data = self.check(self.submission.tracking_id.lower()).json()
        self.assertEqual(data["status_label"], "Responded")
        self.assertEqual(data["public_response"], "Benches are ordered.")
        self.assertNotIn("message", data)
        self.assertNotIn("internal_notes", data)
        self.assertNotIn("contact_email", data)

    def test_unknown_and_malformed_ids_get_the_same_answer(self):
        unknown, malformed = self.check("BASSA-2222-2222"), self.check("hello")
        self.assertEqual(unknown.status_code, 404)
        self.assertEqual(unknown.json(), malformed.json())

    def test_eleventh_check_in_ten_minutes_is_throttled(self):
        for _ in range(10):
            self.check("BASSA-2222-2222")
        self.assertEqual(self.check(self.submission.tracking_id).status_code, 429)


class ModerationTests(TestCase):
    def setUp(self):
        User = get_user_model()
        moderators = Group.objects.create(name="Moderator")
        self.mod = User.objects.create_user("mod", "mod@example.com", "pw-123456!", is_staff=True)
        self.mod.groups.add(moderators)
        self.editor = User.objects.create_user("ed", "ed@example.com", "pw-123456!", is_staff=True)
        self.submission = services.submit("COMPLAINT", "The lab is always locked at 4pm.", is_anonymous=True)
        self.url = f"/django-admin/feedback/feedbacksubmission/{self.submission.pk}/change/"

    def test_staff_without_moderator_role_cannot_open_queue(self):
        self.client.force_login(self.editor)
        self.assertEqual(self.client.get("/django-admin/feedback/feedbacksubmission/").status_code, 403)

    def test_responded_needs_a_public_response(self):
        self.client.force_login(self.mod)
        response = self.client.post(self.url, {"status": "RESPONDED", "public_response": "", "internal_notes": ""})
        self.assertEqual(response.status_code, 200)
        self.submission.refresh_from_db()
        self.assertEqual(self.submission.status, Status.RECEIVED)

    def test_status_change_is_audited_without_message_text(self):
        self.client.force_login(self.mod)
        response = self.client.post(
            self.url, {"status": "RESPONDED", "public_response": "Fixed: the lab now closes at 6pm.", "internal_notes": ""}
        )
        self.assertEqual(response.status_code, 302)
        self.submission.refresh_from_db()
        self.assertIsNotNone(self.submission.responded_at)
        log = AuditLog.objects.get(action="FEEDBACK_STATUS_CHANGED")
        self.assertEqual((log.before, log.after), ({"status": "RECEIVED"}, {"status": "RESPONDED"}))
        self.assertEqual(log.actor, self.mod)
        self.assertNotIn("lab", str(log.before) + str(log.after))


class OverdueTests(TestCase):
    def test_overdue_submissions_are_emailed_once(self):
        Group.objects.get_or_create(name="Alert Admin")[0].user_set.add(
            get_user_model().objects.create_user("mod", "mod@example.com", "pw-123456!")
        )
        late = services.submit("COMPLAINT", "The lab is always locked at 4pm.", is_anonymous=True)
        services.submit("IDEA", "Start a coding club for freshers.", is_anonymous=True)  # not due yet
        later = timezone.now() + timedelta(hours=73)

        self.assertEqual(services.notify_overdue(now=later), 1)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(late.tracking_id, mail.outbox[0].body)
        self.assertNotIn("locked", mail.outbox[0].body)  # no message text in email
        self.assertEqual(services.notify_overdue(now=later), 0)  # not reported twice

    def test_responded_submissions_are_never_overdue(self):
        submission = services.submit("COMPLAINT", "The lab is always locked at 4pm.", is_anonymous=True)
        submission.status = Status.RESPONDED
        submission.save()
        self.assertEqual(services.notify_overdue(now=timezone.now() + timedelta(days=30)), 0)


class FeedbackPrivateMediaTests(TestCase):
    def test_feedback_image_is_private_to_submitter_and_alert_admins(self):
        import shutil
        import tempfile
        from io import BytesIO
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from accounts.roles import ALERT_ADMIN

        tmp_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp_dir, True)
        User = get_user_model()
        owner = User.objects.create_user("voice-owner", "vo@example.com", "pw-123456!")
        stranger = User.objects.create_user("voice-other", "str@example.com", "pw-123456!")
        alert_admin = User.objects.create_user("voice-alert", "va@example.com", "pw-123456!", is_staff=True)
        alert_admin.groups.add(Group.objects.get_or_create(name=ALERT_ADMIN)[0])

        buf = BytesIO()
        Image.new("RGB", (20, 20), color=(20, 80, 120)).save(buf, format="PNG")
        pic = SimpleUploadedFile("evidence.png", buf.getvalue(), content_type="image/png")

        with override_settings(MEDIA_ROOT=tmp_dir):
            owner_client = APIClient()
            owner_client.force_login(owner)
            res = owner_client.post(
                "/api/feedback/",
                {
                    "category": "COMPLAINT",
                    "message": "Private complaint attachment that must stay restricted.",
                    "is_anonymous": "false",
                    "image": pic,
                },
                format="multipart",
            )
            self.assertEqual(res.status_code, 201)
            submission = FeedbackSubmission.objects.get(tracking_id=res.json()["tracking_id"])
            img_url = submission.image.url

            anon = APIClient()
            self.assertEqual(anon.get(img_url).status_code, 403)

            stranger_client = APIClient()
            stranger_client.force_login(stranger)
            self.assertEqual(stranger_client.get(img_url).status_code, 403)

            owner_resp = owner_client.get(img_url)
            self.assertEqual(owner_resp.status_code, 200)
            owner_resp.close()

            alert_client = APIClient()
            alert_client.force_login(alert_admin)
            alert_resp = alert_client.get(img_url)
            self.assertEqual(alert_resp.status_code, 200)
            alert_resp.close()
