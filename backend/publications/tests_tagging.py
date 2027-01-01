from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIClient

from accounts.handles import ensure_handle

from .models import Mention, PublicPublication
from .tagging import find_mentions, find_tags


class FindingTests(SimpleTestCase):
    def test_tags(self):
        text = "#HappyNewYear #happynewyear #2027 #NewYear2027, (#Café) a#b https://x.ng/#top R&#39;D #a"
        self.assertEqual(find_tags(text), ["happynewyear", "newyear2027", "café"])

    def test_mentions(self):
        text = "Hi @Ada_Obi, mail me@uat.ng or https://tiktok.com/@uatfbas (@ben) @ada_obi!"
        self.assertEqual(find_mentions(text), ["ada_obi", "ben"])


class TaggingTests(TestCase):
    def setUp(self):
        cache.clear()
        User = get_user_model()
        self.ada = User.objects.create_user("uat-csc-001", "ada@x.ng", "pw-123456!", first_name="Ada", last_name="Obi")
        self.ben = User.objects.create_user("uat-csc-002", "ben@x.ng", "pw-123456!", first_name="Ben", last_name="Eze")
        self.boss = User.objects.create_superuser("boss", "boss@x.ng", "pw-123456!", first_name="Boss", last_name="Lady")
        for user in (self.ada, self.ben, self.boss):
            ensure_handle(user)

    def as_user(self, user=None):
        client = APIClient()
        if user:
            client.force_login(user)
        return client

    def post(self, user, **fields):
        res = self.as_user(user).post("/api/publications/upload/", fields, format="multipart")
        self.assertEqual(res.status_code, 201, res.content)
        return res.json()

    def test_handles_never_come_from_matric_numbers_and_cannot_pose_as_official(self):
        me = self.as_user(self.ada).get("/api/auth/me/").json()
        self.assertEqual(me["handle"], "ada_obi")
        twin = get_user_model().objects.create_user("uat-csc-003", first_name="Ada", last_name="Obi")
        nameless = get_user_model().objects.create_user("uat-csc-004")
        self.assertRegex(ensure_handle(twin), r"^ada_obi\d{4}$")
        self.assertRegex(ensure_handle(nameless), r"^member\d{5}$")

        client = self.as_user(self.ada)
        for bad in ("bassa", "b_a_s_s_a", "the_admin", "ab", "has space", "ben_eze"):
            self.assertEqual(client.patch("/api/auth/profile/", {"handle": bad}, format="multipart").status_code, 400, bad)
        self.assertEqual(client.patch("/api/auth/profile/", {"handle": "@Ada_Writes"}, format="multipart").status_code, 200)
        self.assertEqual(client.get("/api/auth/me/").json()["handle"], "ada_writes")

    def test_a_tag_finds_its_posts(self):
        self.post(self.ada, summary="Exam tips #Physics #UAT")
        self.post(self.ben, summary="Football today #uat")
        slugs = [r["summary"] for r in self.as_user().get("/api/publications/?tag=UAT").json()["results"]]
        self.assertEqual(len(slugs), 2)
        self.assertEqual(len(self.as_user().get("/api/publications/?tag=physics").json()["results"]), 1)
        self.assertEqual(self.as_user().get("/api/publications/?tag=none").json()["results"], [])
        tags = self.as_user().get("/api/publications/tags/?q=").json()["results"]
        self.assertEqual([(t["value"], t["label"]) for t in tags], [("uat", "2 posts"), ("physics", "1 post")])

    def test_mentions_link_and_notify_only_real_people(self):
        made = self.post(self.ada, summary="Thanks @ben_eze and @nobody_here and me @ada_obi")
        self.assertEqual(sorted(made["mentions"]), ["ada_obi", "ben_eze"])
        ben = self.as_user(self.ben).get("/api/publications/mentions/").json()
        self.assertEqual((ben["unread"], ben["results"][0]["by"], ben["results"][0]["in_comment"]), (1, "Ada Obi", False))
        self.assertEqual(self.as_user(self.ada).get("/api/publications/mentions/").json()["results"], [])

        url = f"/api/publications/posts/{made['slug']}/comments/"
        res = self.as_user(self.ben).post(f"{url}add/", {"body": "You too @ada_obi"}, format="json").json()
        self.assertEqual(res["comment"]["mentions"], ["ada_obi"])
        ada = self.as_user(self.ada)
        self.assertEqual(ada.get("/api/publications/mentions/").json()["unread"], 1)
        self.assertEqual(ada.post("/api/publications/mentions/").json()["unread"], 0)
        self.assertEqual(self.as_user().get("/api/publications/mentions/").status_code, 403)

    def test_hidden_posts_and_deleted_comments_take_their_mentions_away(self):
        made = self.post(self.ada, summary="Hello @ben_eze")
        PublicPublication.objects.filter(slug=made["slug"]).update(is_published=False)
        self.assertEqual(self.as_user(self.ben).get("/api/publications/mentions/").json()["unread"], 0)
        PublicPublication.objects.get(slug=made["slug"]).delete()
        self.assertFalse(Mention.objects.exists())

    def test_official_posts_do_not_reveal_who_typed_them(self):
        made = self.post(self.boss, publisher_type="ASSOCIATION", title="Notice", publisher_name="BASSA", summary="@ben_eze")
        self.assertEqual(made["author_handle"], "bassa")
        self.assertNotIn("boss", str(made).lower())
        self.assertEqual(self.as_user(self.ben).get("/api/publications/mentions/").json()["results"][0]["by"], "BASSA")
        self.assertEqual(self.as_user().get("/api/publications/?by=boss_lady").json()["results"], [])
        self.assertEqual(len(self.as_user().get("/api/publications/?by=bassa").json()["results"]), 1)

    def test_suggestions_are_for_members_and_hide_private_details(self):
        self.assertEqual(self.as_user().get("/api/publications/people/?q=be").status_code, 403)
        res = self.as_user(self.ada).get("/api/publications/people/?q=be")
        self.assertEqual([r["value"] for r in res.json()["results"]], ["ben_eze"])
        self.assertNotIn("uat-csc", res.content.decode())
        self.assertNotIn("x.ng", res.content.decode())
        self.assertEqual(self.as_user(self.ada).get("/api/publications/people/?q=b").json()["results"], [])
