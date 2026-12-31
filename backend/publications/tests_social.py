import asyncio
import json
import time

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import AsyncRequestFactory, TestCase, TransactionTestCase
from rest_framework.test import APIClient

from audit.models import AuditLog
from config.realtime import ensure_realtime_signals, realtime_stream

from .models import PublicationComment, PublicationLike, PublicPublication


class PublicationSocialTests(TestCase):
    def setUp(self):
        cache.clear()
        User = get_user_model()
        self.ada = User.objects.create_user("uat-csc-001", "ada@example.com", "pw-123456!", first_name="Ada", last_name="Obi")
        self.ben = User.objects.create_user("uat-csc-002", "ben@example.com", "pw-123456!")
        self.admin = User.objects.create_superuser("super1", "super1@example.com", "pw-123456!")
        self.post = PublicPublication.objects.create(title="Picnic", publisher_name="BASSA")
        self.url = f"/api/publications/posts/{self.post.slug}/"

    def as_user(self, user=None):
        client = APIClient()
        if user:
            client.force_login(user)
        return client

    def test_everyone_sees_the_same_count_and_each_person_counts_once(self):
        ada, ben = self.as_user(self.ada), self.as_user(self.ben)
        for _ in range(3):
            res = ada.post(f"{self.url}like/", {"liked": True}, format="json")
        self.assertEqual((res.json()["like_count"], res.json()["liked"]), (1, True))
        ben.post(f"{self.url}like/", {"liked": True}, format="json")

        public = self.as_user().get("/api/publications/").json()["results"][0]["social"]
        self.assertEqual((public["like_count"], public["liked"]), (2, False))
        res = ada.post(f"{self.url}like/", {"liked": False}, format="json").json()
        self.assertEqual((res["like_count"], res["liked"]), (1, False))
        self.assertTrue(ben.get(self.url).json()["social"]["liked"])

    def test_saves_are_private(self):
        self.as_user(self.ada).post(f"{self.url}save/", {"saved": True}, format="json")
        self.assertTrue(self.as_user(self.ada).get(self.url).json()["social"]["saved"])
        self.assertFalse(self.as_user(self.ben).get(self.url).json()["social"]["saved"])
        self.assertFalse(self.as_user().get(self.url).json()["social"]["saved"])

    def test_taking_part_needs_an_account_and_a_csrf_token(self):
        for path, body in (("like/", {"liked": True}), ("save/", {"saved": True}), ("comments/add/", {"body": "Hi"})):
            self.assertEqual(self.as_user().post(self.url + path, body, format="json").status_code, 403)
            strict = APIClient(enforce_csrf_checks=True)
            strict.force_login(self.ada)
            self.assertEqual(strict.post(self.url + path, body, format="json").status_code, 403)
        self.assertEqual(self.as_user(self.ada).post(f"{self.url}like/", {}, format="json").status_code, 400)

    def test_comments_are_public_and_do_not_reveal_matric_numbers(self):
        self.as_user(self.ada).post(f"{self.url}comments/add/", {"body": "  Can't wait!  "}, format="json")
        res = self.as_user(self.ben).post(f"{self.url}comments/add/", {"body": "Me too"}, format="json")
        self.assertEqual((res.status_code, res.json()["social"]["comment_count"]), (201, 2))
        self.assertEqual(self.as_user(self.ben).post(f"{self.url}comments/add/", {"body": "   "}, format="json").status_code, 400)
        self.assertEqual(
            self.as_user(self.ben).post(f"{self.url}comments/add/", {"body": "x" * 501}, format="json").status_code, 400
        )
        response = self.as_user().get(f"{self.url}comments/")
        rows = response.json()["results"]
        self.assertEqual([(r["author_name"], r["body"]) for r in rows], [("BASSA member", "Me too"), ("Ada Obi", "Can't wait!")])
        self.assertNotIn("uat-csc", response.content.decode())
        self.assertFalse(any(r["can_delete"] for r in rows))

    def test_comments_come_in_pages(self):
        PublicationComment.objects.bulk_create(
            PublicationComment(publication=self.post, author=self.ada, body=str(n)) for n in range(25)
        )
        first = self.as_user().get(f"{self.url}comments/").json()
        self.assertEqual((len(first["results"]), first["has_more"]), (20, True))
        rest = self.as_user().get(f"{self.url}comments/?before={first['results'][-1]['id']}").json()
        self.assertEqual((len(rest["results"]), rest["has_more"]), (5, False))

    def test_only_the_author_or_a_software_admin_can_delete(self):
        mine, other = (PublicationComment.objects.create(publication=self.post, author=self.ada, body=b) for b in "ab")
        self.assertEqual(self.as_user().delete(f"/api/publications/comments/{mine.pk}/").status_code, 403)
        self.assertEqual(self.as_user(self.ben).delete(f"/api/publications/comments/{mine.pk}/").status_code, 403)
        self.assertEqual(self.as_user(self.ada).delete(f"/api/publications/comments/{mine.pk}/").status_code, 204)
        self.assertFalse(AuditLog.objects.filter(action="PUBLICATION_COMMENT_REMOVED").exists())
        self.assertEqual(self.as_user(self.admin).delete(f"/api/publications/comments/{other.pk}/").status_code, 204)
        self.assertTrue(AuditLog.objects.filter(action="PUBLICATION_COMMENT_REMOVED").exists())

    def test_hidden_posts_cannot_be_used(self):
        PublicPublication.objects.filter(pk=self.post.pk).update(is_published=False)
        ada = self.as_user(self.ada)
        self.assertEqual(ada.post(f"{self.url}like/", {"liked": True}, format="json").status_code, 404)
        self.assertEqual(ada.get(f"{self.url}comments/").status_code, 404)

    def test_comment_flooding_is_limited(self):
        ada = self.as_user(self.ada)
        codes = [ada.post(f"{self.url}comments/add/", {"body": "spam"}, format="json").status_code for _ in range(11)]
        self.assertEqual((codes[9], codes[10]), (201, 429))


class LiveCountsTests(TransactionTestCase):
    def test_an_open_page_is_told_about_someone_elses_like(self):
        cache.clear()
        ensure_realtime_signals()
        user = get_user_model().objects.create_user("u1", "u1@example.com", "pw-123456!")
        post = PublicPublication.objects.create(title="Picnic", publisher_name="BASSA")

        async def next_social(events):
            async for chunk in events:
                text = chunk.decode() if isinstance(chunk, bytes) else chunk
                if "event: social" in text:
                    return json.loads(text.split("data: ", 1)[1])["posts"]

        async def watch():
            response = await realtime_stream(AsyncRequestFactory().get("/api/realtime/stream/"))
            events = response.streaming_content
            before = await next_social(events)
            await PublicationLike.objects.acreate(publication=post, user=user)
            after = await asyncio.wait_for(next_social(events), timeout=5)
            await events.aclose()
            return before, after

        before, after = asyncio.run(watch())
        self.assertEqual([(p["id"], p["like_count"]) for p in before], [(post.pk, 0)])
        self.assertEqual([(p["id"], p["like_count"]) for p in after], [(post.pk, 1)])
        self.assertNotIn("liked", after[0])

    def test_the_local_server_sends_events_as_they_happen(self):
        cache.clear()
        ensure_realtime_signals()
        started = time.monotonic()
        response = self.client.get("/api/realtime/stream/")
        stream = iter(response.streaming_content)
        self.assertIn(b"retry", next(stream))
        self.assertIn(b"event: ready", next(stream))
        response.close()
        self.assertLess(time.monotonic() - started, 5)
