"""Blog rules and queries."""
from django.db.models import Q, QuerySet

from content import workflow
from content.workflow import ContentStatus

from .models import BlogCategory, BlogPost

MIN_BODY_CHARS = 100


def publish_problems(post: BlogPost) -> list[str]:
    problems = []
    if len(post.body.strip()) < MIN_BODY_CHARS:
        problems.append(f"Write at least {MIN_BODY_CHARS} characters in the body.")
    if not post.excerpt.strip():
        problems.append("Add an excerpt for the post card.")
    if post.cover_image and not post.cover_alt.strip():
        problems.append("Add alt text for the cover image.")
    return problems


def transition(post: BlogPost, to: str, actor) -> BlogPost:
    return workflow.transition(post, to, actor, publish_problems, "POST_STATUS_CHANGED")


def published_posts(category_slug: str = "") -> QuerySet[BlogPost]:
    posts = BlogPost.objects.filter(status=ContentStatus.PUBLISHED).select_related(
        "category",
        "author",
        "author__profile",
        "author__student_profile",
        "author__student_profile__department",
    )
    if category_slug:
        posts = posts.filter(category__slug=category_slug)
    return posts


def categories() -> QuerySet[BlogCategory]:
    return BlogCategory.objects.all()


def get_published_post(slug: str) -> BlogPost | None:
    return published_posts().filter(slug=slug).first()


def related_posts(post: BlogPost, limit: int = 3) -> QuerySet[BlogPost]:
    return published_posts().filter(category=post.category).exclude(pk=post.pk)[:limit]


def search_posts(query: str) -> QuerySet[BlogPost]:
    return published_posts().filter(Q(title__icontains=query) | Q(excerpt__icontains=query) | Q(body__icontains=query))
