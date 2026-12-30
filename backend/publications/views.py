import asyncio
import json
import time

from asgiref.sync import sync_to_async
from django.db import close_old_connections
from django.http import StreamingHttpResponse
from django.views.decorators.http import require_GET
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from . import services
from .models import PublicPublication
from .serializers import PublicationUploadSerializer, PublicPublicationSerializer


@api_view(["GET"])
def list_publications(request):
    """Public noticeboard of official school, association, club, brand, and student publications."""
    publisher_type = request.query_params.get("type", "").strip().upper()
    query = request.query_params.get("q", "").strip()
    items = list(services.published_publications(publisher_type=publisher_type, query=query))
    latest_id = max((item.id for item in items), default=0)
    if not items:
        latest = PublicPublication.objects.filter(is_published=True).order_by("-id").values_list("id", flat=True).first()
        latest_id = latest or 0
    return Response(
        {
            "latest_id": latest_id,
            "results": PublicPublicationSerializer(items, many=True, context={"request": request}).data,
        }
    )


@api_view(["GET"])
def publication_notifications(request):
    """Return latest publications or those newer than since_id for the header notification bell."""
    try:
        since_id = max(0, int(request.query_params.get("since_id", "0")))
    except ValueError:
        since_id = 0
    items = list(services.latest_publications_since(since_id=since_id, limit=12))
    latest = PublicPublication.objects.filter(is_published=True).order_by("-id").values_list("id", flat=True).first() or 0
    return Response(
        {
            "latest_id": latest,
            "items": PublicPublicationSerializer(items, many=True, context={"request": request}).data,
        }
    )


def _latest_pub_id() -> int:
    return PublicPublication.objects.filter(is_published=True).order_by("-id").values_list("id", flat=True).first() or 0


def _fetch_pub_events(request, since_id: int) -> list[tuple[int, str]]:
    newer = list(PublicPublication.objects.filter(is_published=True, id__gt=since_id).order_by("id")[:10])
    return [(pub.id, json.dumps(PublicPublicationSerializer(pub, context={"request": request}).data, default=str)) for pub in newer]


@require_GET
async def publication_stream(request):
    """
    Non-blocking async SSE stream pushing newly uploaded publications in real time.
    Pass ?once=1 for deterministic non-blocking test verification.
    """
    from config.realtime import get_realtime_seq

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
        try:
            yield "retry: 3000\n\n"
            if since_id == 0:
                latest = await sync_to_async(_latest_pub_id)()
                if not once:
                    since_id = latest
                    yield f"event: ready\ndata: {json.dumps({'latest_id': latest})}\n\n"

            last_seq = await sync_to_async(get_realtime_seq)()
            deadline = time.monotonic() + 20.0
            while True:
                items = await sync_to_async(_fetch_pub_events)(request, since_id)
                for pub_id, serialized in items:
                    since_id = pub_id
                    yield f"id: {pub_id}\nevent: publication\ndata: {serialized}\n\n"
                if once or time.monotonic() >= deadline:
                    break
                await asyncio.sleep(1.5)
                current_seq = await sync_to_async(get_realtime_seq)()
                if current_seq != last_seq:
                    last_seq = current_seq
        finally:
            await sync_to_async(close_old_connections)()

    response = StreamingHttpResponse(event_stream(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response


@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
def upload_publication(request):
    """Strictly superuser-only endpoint for software admins to upload soft-copy bills & videos."""
    SessionAuthentication().enforce_csrf(request)
    user = request.user
    if not user or not user.is_authenticated or not user.is_superuser:
        return Response(
            {"detail": "Only software admins can upload public information publications."},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = PublicationUploadSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    publication = services.create_publication(
        title=data["title"],
        publisher_type=data["publisher_type"],
        publisher_name=data["publisher_name"],
        summary=data["summary"],
        media_kind=data["media_kind"],
        image=data.get("image"),
        video=data.get("video"),
        external_link=data.get("external_link", ""),
        is_pinned=data.get("is_pinned", False),
        uploaded_by=user,
    )
    return Response(
        PublicPublicationSerializer(publication, context={"request": request}).data,
        status=status.HTTP_201_CREATED,
    )
