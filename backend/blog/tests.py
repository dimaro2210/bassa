from io import StringIO

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import TestCase

from accounts.testing import member_client
from audit.models import AuditLog
from content.workflow import ContentStatus, WorkflowError

from . import services
from .models import BlogCategory, BlogPost

LONG = "This is a long enough body for a blog post. " * 4


def make_user(username, *groups):
    user = get_user_model().objects.create_user(username, f"{username}@example.com", "pw-123456!", is_staff=True)
    for name in groups:
        user.groups.add(Group.objects.get_or_create(name=name)[0])
    return user


class BlogWorkflowTests(TestCase):
    def setUp(self):
        self.editor = make_user("ed", "Editor")
        self.mod = make_user("mod", "Moderator")
        self.post = BlogPost.objects.create(
            title="Hello", excerpt="Short.", body=LONG, category=BlogCategory.objects.create(name="News"), author=self.editor
        )

    def test_editor_submits_moderator_publishes(self):
        services.transition(self.post, ContentStatus.IN_REVIEW, self.editor)
        with self.assertRaises(WorkflowError):
            services.transition(self.post, ContentStatus.PUBLISHED, self.editor)
        post = services.transition(self.post, ContentStatus.PUBLISHED, self.mod)
        self.assertIsNotNone(post.published_at)
        self.assertEqual(AuditLog.objects.filter(action="POST_STATUS_CHANGED").count(), 2)

    def test_publish_gate_needs_a_real_body(self):
        BlogPost.objects.filter(pk=self.post.pk).update(body="Too short.", status=ContentStatus.IN_REVIEW)
        with self.assertRaisesRegex(WorkflowError, "100 characters"):
            services.transition(self.post, ContentStatus.PUBLISHED, self.mod)


class BlogApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_blog", stdout=StringIO())
        BlogPost.objects.create(title="Hidden Draft", excerpt="x", body=LONG, category=BlogCategory.objects.get(name="News"))

    def setUp(self):
        self.client = member_client()

    def test_list_shows_published_newest_first(self):
        data = self.client.get("/api/blog/").json()
        titles = [p["title"] for p in data["results"]]
        self.assertEqual(data["count"], 5)
        self.assertEqual(titles[0], "Welcome to Bassa")
        self.assertNotIn("Hidden Draft", titles)
        self.assertEqual(len(data["categories"]), 4)

    def test_category_filter_and_bad_page(self):
        news = self.client.get("/api/blog/?category=news").json()
        self.assertEqual({p["category"]["slug"] for p in news["results"]}, {"news"})
        self.assertEqual(self.client.get("/api/blog/?page=99").json()["page"], 1)
        self.assertEqual(self.client.get("/api/blog/?page=abc").status_code, 200)

    def test_detail_has_paragraphs_and_related_from_same_category(self):
        data = self.client.get("/api/blog/welcome-to-bassa/").json()
        self.assertEqual(len(data["paragraphs"]), 3)
        self.assertEqual([p["title"] for p in data["related"]], ["Meet Your New Executives"])
        self.assertEqual(self.client.get("/api/blog/hidden-draft/").status_code, 404)

    def test_site_search_includes_posts(self):
        found = [p["title"] for p in self.client.get("/api/search/?q=practical").json()["posts"]]
        self.assertEqual(found, ["How to Prepare for Your First Practical"])
