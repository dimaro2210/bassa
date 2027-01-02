from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import UserProfile

from .models import Mention, PublicationView, PublicPublication
from .services import create_publication


class OwnPostTests(TestCase):
    def setUp(self):
        cache.clear()
        User = get_user_model()
        people = {}
        for name in ("ada", "ben", "chi"):
            people[name] = User.objects.create_user(name, f"{name}@example.com", "x", first_name=name.title())
            UserProfile.objects.update_or_create(user=people[name], defaults={"handle": name})
        self.ada, self.ben, self.chi = (User.objects.get(pk=p.pk) for p in people.values())
        self.admin = User.objects.create_superuser("super1", "super1@example.com", "x")
        self.post = self.write("Hello #bassa @ben")
        self.url = f"/api/publications/posts/{self.post.slug}/"

    def write(self, text, by=None):
        return create_publication(
            title=text[:80], auto_title=True, publisher_type="STUDENT", publisher_name="Ada", media_kind="TEXT",
            summary=text, uploaded_by=by or self.ada,
        )

    def as_user(self, user=None):
        client = APIClient()
        if user:
            client.force_login(user)
        return client

    def seen(self, user, ids):
        return self.as_user(user).post("/api/publications/views/", {"ids": ids}, format="json")

    def profile(self, user):
        return self.as_user(user).get("/api/publications/?by=ada").json()["results"]

    def test_each_person_counts_once_and_only_the_author_is_told(self):
        for _ in range(3):
            self.assertEqual(self.seen(self.ben, [self.post.pk]).status_code, 204)
        self.seen(self.chi, [self.post.pk, 999999])
        self.seen(self.ada, [self.post.pk])
        self.assertEqual(PublicationView.objects.count(), 2)
        self.assertEqual(self.profile(self.ada)[0]["views"], 2)
        self.assertIsNone(self.profile(self.ben)[0]["views"])
        self.assertIsNone(self.profile(None)[0]["views"])
        self.assertEqual(self.as_user(self.ada).get(self.url).json()["views"], 2)

    def test_bad_lists_of_posts_are_refused(self):
        for ids in (None, "1", [True], ["1"], [-1], [2**70], list(range(1, 52))):
            self.assertEqual(self.seen(self.ben, ids).status_code, 400, ids)
        self.assertEqual(self.seen(None, [self.post.pk]).status_code, 403)

    def test_hide_and_show_again(self):
        ada = self.as_user(self.ada)
        self.assertEqual(ada.patch(self.url, {"hidden": True}, format="json").status_code, 200)
        self.assertEqual(self.profile(self.ben), [])
        self.assertEqual(self.as_user(self.ben).get(self.url).status_code, 404)
        self.assertEqual(self.as_user(self.ada).get("/api/publications/").json()["results"], [])
        mine = self.profile(self.ada)
        self.assertEqual((len(mine), mine[0]["hidden_by_author"]), (1, True))
        self.assertEqual(ada.get(self.url).status_code, 200)
        ada.patch(self.url, {"hidden": False}, format="json")
        self.assertEqual(len(self.profile(self.ben)), 1)

    def test_an_admins_decision_stands(self):
        admin, ada = self.as_user(self.admin), self.as_user(self.ada)
        admin.patch(self.url, {"is_published": False}, format="json")
        self.assertEqual(ada.patch(self.url, {"hidden": False}, format="json").status_code, 200)  # nothing to change
        self.assertEqual(ada.patch(self.url, {"hidden": True}, format="json").status_code, 400)
        self.assertEqual(ada.patch(self.url, {"is_published": True}, format="json").status_code, 403)
        self.assertEqual(self.profile(self.ada), [])
        admin.patch(self.url, {"is_published": True}, format="json")
        # Hidden by Ada, then by an admin too: Ada can no longer show it.
        ada.patch(self.url, {"hidden": True}, format="json")
        self.assertEqual(admin.patch(self.url, {"is_published": True}, format="json").status_code, 400)
        admin.patch(self.url, {"is_published": False}, format="json")
        ada.patch(self.url, {"hidden": False}, format="json")
        self.post.refresh_from_db()
        self.assertFalse(self.post.is_published)

    def test_edit_changes_words_tags_and_mentions(self):
        Mention.objects.update(is_read=True)
        response = self.as_user(self.ada).patch(self.url, {"summary": "New words #sug @ben @chi"}, format="json").json()
        self.assertEqual((response["summary"], response["title"]), ("New words #sug @ben @chi",) * 2)
        self.assertEqual(response["slug"], self.post.slug)
        self.assertIsNotNone(response["edited_at"])
        self.assertEqual(list(self.post.tags.values_list("name", flat=True)), ["sug"])
        told = dict(Mention.objects.values_list("user__username", "is_read"))
        self.assertEqual(told, {"ben": True, "chi": False})
        self.as_user(self.ada).patch(self.url, {"summary": "Just words"}, format="json")
        self.assertEqual(Mention.objects.count(), 0)

    def test_an_edit_reaches_open_pages(self):
        from config.realtime import _snapshot

        client = self.as_user(self.ada)
        for change in ({"summary": "New words"}, {"location": "Yenagoa"}):
            before = _snapshot()["publication"]
            client.patch(self.url, change, format="json")
            self.assertNotEqual(_snapshot()["publication"], before, change)

    def test_what_an_edit_may_not_do(self):
        self.assertEqual(self.as_user(self.ada).patch(self.url, {"summary": "  "}, format="json").status_code, 400)
        self.assertEqual(self.as_user(self.ada).patch(self.url, {"summary": "a" * 1501}, format="json").status_code, 400)
        for user in (self.ben, self.admin, None):
            self.as_user(user).patch(self.url, {"summary": "Not mine", "hidden": True}, format="json")
        self.post.refresh_from_db()
        self.assertEqual((self.post.summary, self.post.is_published), ("Hello #bassa @ben", True))
        self.assertEqual(self.as_user(self.ben).patch(self.url, {"summary": "x"}, format="json").status_code, 403)
        strict = APIClient(enforce_csrf_checks=True)
        strict.force_login(self.ada)
        self.assertEqual(strict.patch(self.url, {"summary": "x"}, format="json").status_code, 403)
