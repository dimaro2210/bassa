import asyncio
import json
import time

from asgiref.sync import sync_to_async
from django.db.models import Q
from django.http import Http404, StreamingHttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.http import require_GET
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from accounts.access import Public
from accounts.follows import follows_association
from accounts.models import Follow
from audit.models import record

from . import services
from .models import OFFICIAL_TYPES, PublicPublication
from .serializers import OwnPostSerializer, PublicationManageSerializer, PublicationUploadSerializer, PublicPublicationSerializer
from .social import social_context
from .tagging import posts_by


DEFAULT_LIMIT = 15
MAX_LIMIT = 300


@api_view(["GET"])
@permission_classes([Public])
def list_publications(request):
    """
    The feed, newest first with pinned posts on top.

    ?type= a publisher type or OFFICIAL, ?q= search, ?limit= how many so far,
    ?view=saved, mine or following (signed in), ?view=hidden (content managers),
    ?tag= a hashtag, ?by= an @name.
    """
    params = request.query_params
    user = request.user
    view = params.get("view", "")
    # On your own profile you also see the posts you hid.
    own_profile = user.is_authenticated and params.get("by", "").lower() == (getattr(user, "profile", None) and user.profile.handle)
    items = services.published_publications(
        publisher_type=params.get("type", "").strip().upper(),
        query=params.get("q", ""),
        owner=user if own_profile else None,
    )
    if view in ("saved", "mine", "following", "hidden") and not user.is_authenticated:
        items = items.none()
    elif view == "saved":
        items = items.filter(saves__user=user)
    elif view == "mine":
        items = items.filter(uploaded_by=user)
    elif view == "hidden":
        items = (
            PublicPublication.objects.filter(is_published=False, hidden_by_author=False)
            .select_related("uploaded_by__profile")
            .prefetch_related(services.post_mentions(), "photos")
            if services.is_content_manager(user)
            else items.none()
        )
    elif view == "following":
        mine = Q(uploaded_by__in=Follow.objects.filter(follower=user).values("followed")) & ~Q(publisher_type__in=OFFICIAL_TYPES)
        items = items.filter(mine | Q(publisher_type__in=OFFICIAL_TYPES) if follows_association(user) else mine)
    if params.get("tag"):
        items = items.filter(tags__name=params["tag"].lower())
    if params.get("by"):
        items = posts_by(items, params["by"])
    try:
        limit = min(MAX_LIMIT, max(1, int(params.get("limit", DEFAULT_LIMIT))))
    except ValueError:
        limit = DEFAULT_LIMIT
    page = list(items[: limit + 1])
    shown = page[:limit]
    return Response(
        {
            "latest_id": _latest_pub_id(),
            "has_more": len(page) > limit and limit < MAX_LIMIT,
            "can_manage": services.is_content_manager(user),
            "results": PublicPublicationSerializer(shown, many=True, context=social_context(shown, request)).data,
        }
    )


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([Public])
def publication_detail(request, slug: str):
    """
    GET: one post and up to three others for its page.
    DELETE: its author, or a content manager.
    PATCH: the words and hiding for its author; pin and hide for content managers.
    """
    if request.method != "GET":
        return _manage_publication(request, slug)
    publication = services.published_publications(owner=request.user).filter(slug=slug).first()
    if publication is None:
        raise Http404("Publication not found.")
    more = list(services.published_publications().exclude(pk=publication.pk)[:3])
    context = social_context([publication, *more], request)
    data = PublicPublicationSerializer(publication, context=context).data
    return Response(
        {
            **data,
            "can_manage": services.is_content_manager(request.user),
            "more": PublicPublicationSerializer(more, many=True, context=context).data,
        }
    )


def _manage_publication(request, slug: str) -> Response:
    SessionAuthentication().enforce_csrf(request)
    user = request.user
    publication = get_object_or_404(PublicPublication, slug=slug)
    manager = services.is_content_manager(user)
    own = user.is_authenticated and publication.uploaded_by_id == user.pk
    if not (manager or own):
        return Response({"detail": "You can only change your own posts."}, status=status.HTTP_403_FORBIDDEN)
    if request.method == "DELETE":
        services.delete_publication(publication, user)
        return Response(status=status.HTTP_204_NO_CONTENT)

    if own and {"summary", "hidden", "location"} & set(request.data):
        return _change_own(request, publication, manager)
    if not manager:
        return Response({"detail": "Only an admin can do that."}, status=status.HTTP_403_FORBIDDEN)

    serializer = PublicationManageSerializer(data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    changes = serializer.validated_data
    if publication.hidden_by_author and "is_published" in changes:
        if changes["is_published"]:
            return Response({"detail": "The person who posted this hid it."}, status=status.HTTP_400_BAD_REQUEST)
        changes["hidden_by_author"] = False  # now it is the admin's decision
    before = {field: getattr(publication, field) for field in changes}
    for field, value in changes.items():
        setattr(publication, field, value)
    publication.save(update_fields=list(changes))
    record(user, "PUBLICATION_UPDATED", publication, before=before, after=dict(changes))
    return Response(PublicPublicationSerializer(publication, context={"request": request}).data)


def _change_own(request, publication: PublicPublication, manager: bool) -> Response:
    """An author's new words, or hiding the post and showing it again."""
    serializer = OwnPostSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    wanted = serializer.validated_data
    if "summary" in wanted:
        if publication.is_official and not manager:
            return Response({"detail": "Only an admin can edit official posts."}, status=status.HTTP_403_FORBIDDEN)
        if not wanted["summary"].strip() and not (publication.image or publication.video or not publication.auto_title):
            return Response({"detail": "A post without photos needs some words."}, status=status.HTTP_400_BAD_REQUEST)
        services.edit_publication(publication, wanted["summary"])
    if "location" in wanted:
        publication.location = wanted["location"].strip()
        publication.edited_at = timezone.now()
        publication.save(update_fields=["location", "edited_at"])
    if "hidden" in wanted and wanted["hidden"] != publication.hidden_by_author:
        if not publication.is_published and not publication.hidden_by_author:
            return Response({"detail": "An admin has hidden this post."}, status=status.HTTP_400_BAD_REQUEST)
        publication.hidden_by_author = wanted["hidden"]
        publication.is_published = not wanted["hidden"]
        publication.save(update_fields=["hidden_by_author", "is_published"])
    return Response(PublicPublicationSerializer(publication, context=social_context([publication], request)).data)


@api_view(["GET"])
@permission_classes([Public])
def publication_notifications(request):
    """Return latest publications or those newer than since_id for the header notification bell."""
    try:
        since_id = max(0, int(request.query_params.get("since_id", "0")))
    except ValueError:
        since_id = 0
    items = list(services.latest_publications_since(since_id=since_id, limit=12))
    return Response(
        {
            "latest_id": _latest_pub_id(),
            "items": PublicPublicationSerializer(items, many=True, context=social_context(items, request)).data,
        }
    )


def _latest_pub_id() -> int:
    return services.published_publications("OFFICIAL").order_by("-id").values_list("id", flat=True).first() or 0


def _fetch_pub_events(request, since_id: int) -> list[tuple[int, str]]:
    newer = list(services.published_publications("OFFICIAL").filter(id__gt=since_id).order_by("id")[:10])
    return [(pub.id, json.dumps(PublicPublicationSerializer(pub, context={"request": request}).data, default=str)) for pub in newer]


@require_GET
async def publication_stream(request):
    """
    Non-blocking async SSE stream pushing newly uploaded publications in real time.
    Pass ?once=1 for deterministic non-blocking test verification.
    """
    from config.realtime import newest_seq, work

    try:
        since_id = max(0, int(request.GET.get("since_id", "0")))
    except ValueError:
        since_id = 0
    once = request.GET.get("once") == "1"

    if once:
        chunks = [b"retry: 3000\n\n"]
        if since_id == 0:
            latest = await sync_to_async(_latest_pub_id)()
            since_id = latest
            chunks.append(f"event: ready\ndata: {json.dumps({'latest_id': latest})}\n\n".encode("utf-8"))
        items = await sync_to_async(_fetch_pub_events)(request, since_id)
        for pub_id, serialized in items:
            chunks.append(f"id: {pub_id}\nevent: publication\ndata: {serialized}\n\n".encode("utf-8"))
        response = StreamingHttpResponse(iter(chunks), content_type="text/event-stream")
        response["Cache-Control"] = "no-cache"
        response["X-Accel-Buffering"] = "no"
        return response

    async def event_stream():
        nonlocal since_id
        yield "retry: 3000\n\n"
        if since_id == 0:
            since_id = await work(_latest_pub_id)
            yield f"event: ready\ndata: {json.dumps({'latest_id': since_id})}\n\n"
        last_seq = None
        deadline = time.monotonic() + 20.0
        while time.monotonic() < deadline:
            seq = await newest_seq()
            if seq != last_seq:
                last_seq = seq
                for pub_id, serialized in await work(_fetch_pub_events, request, since_id):
                    since_id = pub_id
                    yield f"id: {pub_id}\nevent: publication\ndata: {serialized}\n\n"
            await asyncio.sleep(1.5)

    response = StreamingHttpResponse(event_stream(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response


class PostThrottle(UserRateThrottle):
    scope = "publication_post"

    def allow_request(self, request, view):
        return services.is_content_manager(request.user) or super().allow_request(request, view)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@throttle_classes([PostThrottle])
@parser_classes([MultiPartParser, FormParser])
def upload_publication(request):
    """Post to the feed: anyone signed in, under their own name. Official posts: content managers."""
    SessionAuthentication().enforce_csrf(request)
    user = request.user
    manager = services.is_content_manager(user)
    serializer = PublicationUploadSerializer(data=request.data, context={"is_manager": manager})
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    if data["video"] is not None:
        if not manager and services.videos_today(user) >= services.VIDEOS_A_DAY:
            return Response(
                {"detail": f"You can post {services.VIDEOS_A_DAY} videos a day. Try again tomorrow."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        services.remove_old_videos()
    # Nobody else can post under a chosen name, so a post always shows who made it.
    name = (manager and data["publisher_name"]) or services.display_name(user)
    publication = services.create_publication(
        title=data["title"] or services.title_from(data["summary"], name),
        auto_title=not data["title"],
        publisher_type=data["publisher_type"],
        publisher_name=name,
        summary=data["summary"],
        media_kind=data["media_kind"],
        photos=data["image"],
        video=data["video"],
        location=data["location"],
        grid=data["grid"],
        external_link=data["external_link"],
        is_pinned=manager and data["is_pinned"],
        uploaded_by=user,
    )
    return Response(
        PublicPublicationSerializer(publication, context={"request": request}).data,
        status=status.HTTP_201_CREATED,
    )
