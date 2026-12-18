"""Creative Admin Control Center endpoints (Blog, Announcements, Portal Guides, Showcase)."""
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from audit.models import record
from blog.models import BlogCategory, BlogPost
from content.workflow import ContentStatus
from faculty.models import Announcement
from guides.models import Guide, GuideCategory, GuideStep, GuideVerification
from showcase.models import CreativeProfile, StudentProject, SubmissionStatus

from .permissions import require_branch

IsCreativeAdmin = require_branch("creative")


def _serialize_post(post: BlogPost, request) -> dict:
    return {
        "id": post.pk,
        "title": post.title,
        "slug": post.slug,
        "excerpt": post.excerpt,
        "body": post.body,
        "category_id": post.category_id,
        "category_name": post.category.name,
        "author_display": post.author_display or post.byline,
        "cover_url": request.build_absolute_uri(post.cover_image.url) if post.cover_image else None,
        "cover_alt": post.cover_alt,
        "status": post.status,
        "status_label": post.get_status_display(),
        "is_sample": post.is_sample,
        "published_at": post.published_at,
        "updated_at": post.updated_at,
    }


def _serialize_guide(guide: Guide) -> dict:
    return {
        "id": guide.pk,
        "title": guide.title,
        "slug": guide.slug,
        "summary": guide.summary,
        "category": guide.category,
        "category_label": guide.get_category_display(),
        "status": guide.status,
        "status_label": guide.get_status_display(),
        "is_sample": guide.is_sample,
        "is_stale": guide.is_stale,
        "last_verified_at": guide.last_verified_at,
        "published_at": guide.published_at,
        "steps": [
            {"id": s.pk, "order": s.order, "title": s.title, "body": s.body}
            for s in guide.steps.all()
        ],
    }


@api_view(["GET", "POST"])
@permission_classes([IsCreativeAdmin])
def creative_blog(request):
    if request.method == "GET":
        posts = BlogPost.objects.select_related("category", "author").order_by("-updated_at")
        categories = list(BlogCategory.objects.values("id", "name", "slug", "display_order"))
        return Response(
            {
                "categories": categories,
                "results": [_serialize_post(p, request) for p in posts],
            }
        )

    SessionAuthentication().enforce_csrf(request)
    title = str(request.data.get("title", "")).strip()
    excerpt = str(request.data.get("excerpt", "")).strip()
    body = str(request.data.get("body", "")).strip()
    category_id = request.data.get("category_id")
    author_display = str(request.data.get("author_display", "")).strip()
    publish_now = bool(request.data.get("publish", True))

    if not title or not excerpt or not body:
        return Response({"detail": "Title, excerpt, and body are required."}, status=400)

    category = BlogCategory.objects.filter(pk=category_id).first() if category_id else BlogCategory.objects.first()
    if category is None:
        category = BlogCategory.objects.create(name="News", display_order=0)

    post_status = ContentStatus.PUBLISHED if publish_now else ContentStatus.DRAFT
    post = BlogPost.objects.create(
        title=title[:160],
        excerpt=excerpt[:300],
        body=body,
        category=category,
        author=request.user,
        author_display=author_display[:120] or (request.user.get_full_name() or "BASSA Creative Admin"),
        status=post_status,
        published_at=timezone.now() if publish_now else None,
        is_sample=False,
    )
    record(request.user, "BLOG_POST_CREATED", post, after={"status": post.status})
    return Response(_serialize_post(post, request), status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsCreativeAdmin])
def creative_blog_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    post = get_object_or_404(BlogPost, pk=pk)
    if request.method == "DELETE":
        record(request.user, "BLOG_POST_DELETED", post, before={"title": post.title})
        post.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    before_status = post.status
    data = request.data
    if "title" in data and str(data["title"]).strip():
        post.title = str(data["title"]).strip()[:160]
    if "excerpt" in data:
        post.excerpt = str(data["excerpt"]).strip()[:300]
    if "body" in data and str(data["body"]).strip():
        post.body = str(data["body"]).strip()
    if "category_id" in data:
        cat = BlogCategory.objects.filter(pk=data["category_id"]).first()
        if cat:
            post.category = cat
    if "author_display" in data:
        post.author_display = str(data["author_display"]).strip()[:120]
    if "is_sample" in data:
        post.is_sample = bool(data["is_sample"])
    if "status" in data and data["status"] in ContentStatus.values:
        post.status = data["status"]
        if post.status == ContentStatus.PUBLISHED and post.published_at is None:
            post.published_at = timezone.now()
    post.save()
    if post.status != before_status:
        record(request.user, "BLOG_STATUS_CHANGED", post, before={"status": before_status}, after={"status": post.status})
    return Response(_serialize_post(post, request))


@api_view(["GET", "POST"])
@permission_classes([IsCreativeAdmin])
def creative_announcements(request):
    if request.method == "GET":
        items = Announcement.objects.order_by("-published_at")
        return Response(
            {
                "results": [
                    {
                        "id": a.pk,
                        "title": a.title,
                        "body": a.body,
                        "published_at": a.published_at,
                        "is_published": a.is_published,
                    }
                    for a in items
                ]
            }
        )

    SessionAuthentication().enforce_csrf(request)
    title = str(request.data.get("title", "")).strip()
    body = str(request.data.get("body", "")).strip()
    if not title or not body:
        return Response({"detail": "Title and announcement body are required."}, status=400)
    item = Announcement.objects.create(
        title=title[:200],
        body=body,
        published_at=timezone.now(),
        is_published=bool(request.data.get("is_published", True)),
    )
    record(request.user, "ANNOUNCEMENT_CREATED", item, after={"title": item.title})
    return Response(
        {
            "id": item.pk,
            "title": item.title,
            "body": item.body,
            "published_at": item.published_at,
            "is_published": item.is_published,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["PATCH", "DELETE"])
@permission_classes([IsCreativeAdmin])
def creative_announcement_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    item = get_object_or_404(Announcement, pk=pk)
    if request.method == "DELETE":
        record(request.user, "ANNOUNCEMENT_DELETED", item, before={"title": item.title})
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    if "title" in request.data and str(request.data["title"]).strip():
        item.title = str(request.data["title"]).strip()[:200]
    if "body" in request.data and str(request.data["body"]).strip():
        item.body = str(request.data["body"]).strip()
    if "is_published" in request.data:
        item.is_published = bool(request.data["is_published"])
    item.save()
    return Response(
        {
            "id": item.pk,
            "title": item.title,
            "body": item.body,
            "published_at": item.published_at,
            "is_published": item.is_published,
        }
    )


@api_view(["GET", "POST"])
@permission_classes([IsCreativeAdmin])
def creative_guides(request):
    if request.method == "GET":
        guides = Guide.objects.prefetch_related("steps").order_by("last_verified_at", "title")
        return Response(
            {
                "categories": [{"value": v, "label": l} for v, l in GuideCategory.choices],
                "results": [_serialize_guide(g) for g in guides],
            }
        )

    SessionAuthentication().enforce_csrf(request)
    title = str(request.data.get("title", "")).strip()
    summary = str(request.data.get("summary", "")).strip()
    category = str(request.data.get("category", GuideCategory.REGISTRATION)).strip()
    steps = request.data.get("steps") or []
    publish_now = bool(request.data.get("publish", True))

    if not title or not summary:
        return Response({"detail": "Title and summary are required."}, status=400)
    if category not in GuideCategory.values:
        return Response({"detail": "Invalid guide category."}, status=400)

    now = timezone.now()
    guide = Guide.objects.create(
        title=title[:160],
        summary=summary[:300],
        category=category,
        owner=request.user,
        status=ContentStatus.PUBLISHED if publish_now else ContentStatus.DRAFT,
        last_verified_at=now,
        published_at=now if publish_now else None,
        is_sample=False,
    )
    for idx, step in enumerate(steps, start=1):
        st_title = str(step.get("title", "")).strip()
        st_body = str(step.get("body", "")).strip()
        if st_title and st_body:
            GuideStep.objects.create(guide=guide, order=idx, title=st_title[:160], body=st_body)
    if guide.steps.exists():
        GuideVerification.objects.create(guide=guide, verified_by=request.user, note="Verified in Control Center")
    record(request.user, "GUIDE_CREATED", guide, after={"status": guide.status})
    return Response(_serialize_guide(guide), status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsCreativeAdmin])
def creative_guide_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    guide = get_object_or_404(Guide, pk=pk)
    if request.method == "DELETE":
        record(request.user, "GUIDE_DELETED", guide, before={"title": guide.title})
        guide.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    data = request.data
    if "title" in data and str(data["title"]).strip():
        guide.title = str(data["title"]).strip()[:160]
    if "summary" in data and str(data["summary"]).strip():
        guide.summary = str(data["summary"]).strip()[:300]
    if "category" in data and data["category"] in GuideCategory.values:
        guide.category = data["category"]
    if data.get("mark_verified"):
        now = timezone.now()
        guide.last_verified_at = now
        GuideVerification.objects.create(guide=guide, verified_by=request.user, note="Verified via Control Center")
    if "status" in data and data["status"] in ContentStatus.values:
        guide.status = data["status"]
        if guide.status == ContentStatus.PUBLISHED and guide.published_at is None:
            guide.published_at = timezone.now()
    if "is_sample" in data:
        guide.is_sample = bool(data["is_sample"])
    guide.save()
    return Response(_serialize_guide(guide))


@api_view(["GET"])
@permission_classes([IsCreativeAdmin])
def creative_showcase(request):
    projects = StudentProject.objects.select_related("department").order_by("-created_at")
    creatives = CreativeProfile.objects.select_related("department").order_by("-created_at")
    return Response(
        {
            "projects": [
                {
                    "id": p.pk,
                    "title": p.title,
                    "tagline": p.tagline,
                    "builder_name": p.builder_name,
                    "category_label": p.get_category_display(),
                    "department_name": p.department.name if p.department else None,
                    "status": p.status,
                    "status_label": p.get_status_display(),
                    "is_featured": p.is_featured,
                    "is_sample": p.is_sample,
                    "created_at": p.created_at,
                }
                for p in projects
            ],
            "creatives": [
                {
                    "id": c.pk,
                    "full_name": c.full_name,
                    "brand_name": c.brand_name,
                    "craft_label": c.get_craft_display(),
                    "department_name": c.department.name if c.department else None,
                    "status": c.status,
                    "status_label": c.get_status_display(),
                    "is_featured": c.is_featured,
                    "is_sample": c.is_sample,
                    "created_at": c.created_at,
                }
                for c in creatives
            ],
        }
    )


@api_view(["PATCH"])
@permission_classes([IsCreativeAdmin])
def creative_showcase_project(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    project = get_object_or_404(StudentProject, pk=pk)
    before = {"status": project.status, "is_featured": project.is_featured}
    if "status" in request.data and request.data["status"] in SubmissionStatus.values:
        project.status = request.data["status"]
    if "is_featured" in request.data:
        project.is_featured = bool(request.data["is_featured"])
        if project.is_featured:
            project.status = SubmissionStatus.APPROVED
    project.save()
    record(
        request.user,
        "SHOWCASE_PROJECT_MODERATED",
        project,
        before=before,
        after={"status": project.status, "is_featured": project.is_featured},
    )
    return Response({"id": project.pk, "status": project.status, "is_featured": project.is_featured})


@api_view(["PATCH"])
@permission_classes([IsCreativeAdmin])
def creative_showcase_profile(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    profile = get_object_or_404(CreativeProfile, pk=pk)
    before = {"status": profile.status, "is_featured": profile.is_featured}
    if "status" in request.data and request.data["status"] in SubmissionStatus.values:
        profile.status = request.data["status"]
    if "is_featured" in request.data:
        profile.is_featured = bool(request.data["is_featured"])
        if profile.is_featured:
            profile.status = SubmissionStatus.APPROVED
    profile.save()
    record(
        request.user,
        "SHOWCASE_CREATIVE_MODERATED",
        profile,
        before=before,
        after={"status": profile.status, "is_featured": profile.is_featured},
    )
    return Response({"id": profile.pk, "status": profile.status, "is_featured": profile.is_featured})
