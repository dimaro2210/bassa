from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from publications.models import PublicPublication, PublisherType

from .follows import unread_people
from .handles import ensure_handle
from .models import Follow, ProfileView


class FollowTests(TestCase):
    def setUp(self):
        cache.clear()
        User = get_user_model()
        self.ada = User.objects.create_user("uat-csc-001", "ada@x.ng", "pw-123456!", first_name="Ada", last_name="Obi")
        self.ben = User.objects.create_user("uat-csc-002", "ben@x.ng", "pw-123456!", first_name="Ben", last_name="Eze")
        for user in (self.ada, self.ben):
            ensure_handle(user)
        self.as_ada, self.as_ben = APIClient(), APIClient()
        self.as_ada.force_login(self.ada)
        self.as_ben.force_login(self.ben)

    def follow(self, client, handle, on=True):
        return client.post(f"/api/people/{handle}/follow/", {"following": on}, format="json")

    def test_following_counts_once_and_can_be_undone(self):
        for _ in range(2):
            res = self.follow(self.as_ben, "ada_obi")
        self.assertEqual(res.json(), {"is_following": True, "follower_count": 1, "following_count": 0})
        ada = self.as_ben.get("/api/people/ada_obi/").json()
        self.assertEqual((ada["is_following"], ada["follows_me"], ada["follower_count"]), (True, False, 1))
        self.assertTrue(self.as_ada.get("/api/people/ben_eze/").json()["follows_me"])
        names = [p["handle"] for p in self.as_ada.get("/api/people/ada_obi/followers/").json()["results"]]
        self.assertEqual(names, ["ben_eze"])
        names = [p["handle"] for p in self.as_ada.get("/api/people/ben_eze/following/").json()["results"]]
        self.assertEqual(names, ["ada_obi"])
        self.assertEqual(self.follow(self.as_ben, "ada_obi", False).json()["follower_count"], 0)

    def test_nobody_follows_themselves_or_a_suspended_account(self):
        self.assertEqual(self.follow(self.as_ben, "ben_eze").status_code, 400)
        self.follow(self.as_ben, "ada_obi")
        self.ada.is_active = False
        self.ada.save()
        self.assertEqual(self.follow(self.as_ben, "ada_obi").status_code, 404)
        self.assertEqual(self.as_ben.get("/api/people/ben_eze/").json()["following_count"], 0)
        self.assertEqual(self.as_ben.get("/api/people/ben_eze/following/").json()["results"], [])

    def test_follower_lists_hold_no_private_details(self):
        self.follow(self.as_ben, "ada_obi")
        res = self.as_ada.get("/api/people/ada_obi/followers/")
        self.assertEqual(set(res.json()["results"][0]), {"handle", "name", "avatar_url", "is_following", "is_me"})
        self.assertNotIn("uat-csc", res.content.decode())

    def test_posts_say_whether_i_follow_the_author_and_have_their_own_feed(self):
        mine = {"uploaded_by": self.ada, "publisher_name": "Ada"}
        PublicPublication.objects.create(title="Mine", publisher_type=PublisherType.STUDENT, **mine)
        PublicPublication.objects.create(title="Official", publisher_type=PublisherType.SCHOOL, **mine)
        self.assertEqual(self.as_ben.get("/api/publications/?view=following").json()["results"], [])
        self.follow(self.as_ben, "ada_obi")
        found = self.as_ben.get("/api/publications/?view=following").json()["results"]
        self.assertEqual([(p["title"], p["author_followed"]) for p in found], [("Mine", True)])
        everyone = {p["title"]: p["author_followed"] for p in APIClient().get("/api/publications/").json()["results"]}
        self.assertEqual(everyone, {"Mine": False, "Official": False})
        self.assertEqual(APIClient().get("/api/publications/?view=following").json()["results"], [])

    def test_a_new_follower_and_a_profile_visit_are_announced(self):
        self.follow(self.as_ben, "ada_obi")
        for _ in range(3):
            self.as_ben.get("/api/people/ada_obi/")
        self.as_ada.get("/api/people/ada_obi/")  # looking at yourself is not a visit
        notices = self.as_ada.get("/api/auth/notices/")
        data = notices.json()
        self.assertEqual((data["unread"], data["visits"]["count"], data["followers"][0]["name"]), (2, 1, "Ben Eze"))
        self.assertEqual(set(data["visits"]), {"count", "last_at", "is_read"})
        self.assertEqual(self.as_ada.post("/api/auth/notices/").json()["unread"], 0)
        self.as_ben.get("/api/people/ada_obi/")
        self.assertEqual(unread_people(self.ada), 0)
        ProfileView.objects.update(seen_at=timezone.now() - timedelta(hours=25))
        self.as_ben.get("/api/people/ada_obi/")
        self.assertEqual(unread_people(self.ada), 1)
        self.assertEqual(self.as_ben.get("/api/auth/notices/").json()["visits"], None)

    def test_a_visitor_is_never_named(self):
        self.as_ben.get("/api/people/ada_obi/")
        body = self.as_ada.get("/api/auth/notices/").content.decode()
        self.assertNotIn("Ben", body)
        self.assertNotIn("ben_eze", body)
        self.assertEqual(Follow.objects.count(), 0)

    def test_bassa_has_a_profile_people_can_open_and_follow(self):
        PublicPublication.objects.create(title="Notice", publisher_type=PublisherType.ASSOCIATION, publisher_name="BASSA", uploaded_by=self.ada)
        post = self.as_ben.get("/api/publications/").json()["results"][0]
        self.assertEqual((post["author_handle"], post["author_followed"]), ("bassa", False))
        self.assertTrue(post["author_avatar_url"].endswith("/images/bassa-logo.webp"))
        page = self.as_ben.get("/api/people/bassa/").json()
        self.assertEqual((page["name"], page["post_count"], page["is_official"]), ("BASSA", 1, True))
        self.assertEqual(self.follow(self.as_ben, "bassa").json()["follower_count"], 1)
        mine = self.as_ben.get("/api/publications/?view=following").json()["results"]
        self.assertEqual([(p["title"], p["author_followed"]) for p in mine], [("Notice", True)])
        self.assertEqual(self.as_ada.get("/api/publications/?view=following").json()["results"], [])
        # Nobody can sign in to it.
        account = get_user_model().objects.get(username="bassa-official")
        self.assertFalse(account.has_usable_password() or account.email or account.is_staff or account.groups.exists())
