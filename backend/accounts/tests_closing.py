import shutil
import tempfile
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Follow, Membership, Notice, StudentProfile, UserProfile
from accounts.roles import CREATIVE_ADMIN
from elections.models import CandidateApplication, Election, ElectoralPosition, Vote
from feedback.models import FeedbackSubmission
from publications.models import PublicationComment, PublicPublication
from publications.tests import PNG_1X1

User = get_user_model()
URL = "/api/auth/delete-account/"


class DeleteMyAccountTests(TestCase):
    def setUp(self):
        cache.clear()
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media, True)
        setting = override_settings(MEDIA_ROOT=media)
        setting.enable()
        self.addCleanup(setting.disable)
        self.media = Path(media)
        self.boss = User.objects.create_superuser("boss", "boss@example.com", "x")
        self.ada = self.person("ada")
        self.ben = self.person("ben")
        self.client = self.as_user(self.ada)

    def person(self, name):
        user = User.objects.create_user(name, f"{name}@example.com", "Right-pass-1", first_name=name.title(), last_name="Obi")
        UserProfile.objects.update_or_create(user=user, defaults={"handle": name})
        Membership.objects.create(user=user)
        return user

    def as_user(self, user):
        client = APIClient()
        client.force_login(user)
        return client

    def delete(self, password="Right-pass-1", client=None):
        return (client or self.client).post(URL, {"password": password}, format="json")

    def election(self, **state):
        election = Election.objects.create(title="Faculty", description="d", **{"nominations_open": False, **state})
        position = ElectoralPosition.objects.create(election=election, title="President")
        StudentProfile.objects.get_or_create(user=self.ada, defaults={"matric_number": "UAT/1"})
        candidate = CandidateApplication.objects.create(position=position, full_name="C", matric_number="UAT/9", cgpa="4.00")
        Vote.objects.create(voter=self.ada, position=position, candidate=candidate)
        return election, candidate

    def test_everything_goes(self):
        made = self.client.post(
            "/api/publications/upload/", {"summary": "Hi", "image": [SimpleUploadedFile("a.png", PNG_1X1), SimpleUploadedFile("b.png", PNG_1X1)]},
            format="multipart",
        )
        self.assertEqual(made.status_code, 201)
        theirs = PublicPublication.objects.create(title="Ben's", publisher_name="Ben", uploaded_by=self.ben)
        PublicationComment.objects.create(publication=theirs, author=self.ada, body="Nice")
        Follow.objects.create(follower=self.ben, followed=self.ada)
        report = FeedbackSubmission.objects.create(message="m", response_due_by=timezone.now(), submitter=self.ada, contact_name="Ada", contact_email="ada@example.com")
        elsewhere = self.as_user(self.ada)
        with patch("accounts.closing.notify") as email:
            self.assertEqual(self.delete().status_code, 204)
        self.assertEqual(email.call_args.args, ("account_deleted", "ada@example.com"))
        self.assertFalse(User.objects.filter(username="ada").exists())
        self.assertEqual(list(PublicPublication.objects.all()), [theirs])
        self.assertEqual((PublicationComment.objects.count(), Follow.objects.count()), (0, 0))
        self.assertEqual([p for p in self.media.rglob("*") if p.is_file()], [])
        report.refresh_from_db()
        self.assertEqual((report.message, report.contact_name, report.contact_email), ("m", "", ""))
        for client in (self.client, elsewhere):
            self.assertFalse(client.get("/api/auth/me/").json()["authenticated"])
        self.assertEqual(Notice.objects.get(user=self.boss).text, "Ada Obi deleted their account")
        self.assertEqual(self.as_user(self.ben).get("/api/people/ada/").status_code, 404)

    def test_the_password_is_needed_and_guesses_run_out(self):
        for _ in range(12):
            last = self.delete("wrong")
        self.assertEqual(last.status_code, 429)
        self.assertEqual(self.delete("").status_code, 429)
        self.assertEqual(APIClient().post(URL, {"password": "Right-pass-1"}, format="json").status_code, 403)
        strict = APIClient(enforce_csrf_checks=True)
        strict.force_login(self.ben)
        self.assertEqual(strict.post(URL, {"password": "Right-pass-1"}, format="json").status_code, 403)
        self.assertEqual(User.objects.count(), 3)

    def test_admins_must_step_down_first(self):
        self.ada.groups.add(Group.objects.get_or_create(name=CREATIVE_ADMIN)[0])
        answer = self.delete()
        self.assertEqual(answer.status_code, 400)
        self.assertIn("admin role", answer.json()["detail"])

    def test_nobody_votes_twice(self):
        election, candidate = self.election(voting_open=True)
        self.assertIn("election", self.delete().json()["detail"])
        self.assertTrue(User.objects.filter(pk=self.ada.pk).exists())
        # Once it has closed the vote stays counted, and nobody can tell whose it was.
        Election.objects.update(voting_open=False)
        self.assertEqual(self.delete().status_code, 204)
        self.assertEqual(candidate.votes_received.count(), 1)
        voter = Vote.objects.get().voter
        self.assertEqual((voter.get_full_name(), voter.email, voter.is_active, voter.has_usable_password()), ("", "", False, False))
        self.assertFalse(StudentProfile.objects.filter(matric_number="UAT/1").exists())
        listed = self.as_user(self.boss).get("/api/control/students/").json()["results"]
        self.assertEqual([r["name"] for r in listed], ["Ben Obi"])

    def test_the_same_email_can_join_again(self):
        self.delete()
        User.objects.create_user("new", "ada@example.com", "x")
