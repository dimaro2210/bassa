import json
import time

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


@require_GET
def publication_stream(request):
    """
    Server-Sent Events (SSE) stream pushing newly uploaded publications in real time.

    Holds a connection up to ~20s per cycle (EventSource reconnects automatically) so
    WSGI worker threads stay responsive across runserver and multi-worker Gunicorn.
    Pass ?once=1 for non-blocking test verification.
    """
    try:
        since_id = max(0, int(request.GET.get("since_id", "0")))
    except ValueError:
        since_id = 0
    once = request.GET.get("once") == "1"

    def event_stream():
        nonlocal since_id
        yield "retry: 3000\n\n"
        if since_id == 0:
            latest = (
                PublicPublication.objects.filter(is_published=True).order_by("-id").values_list("id", flat=True).first()
                or 0
            )
            if not once:
                since_id = latest
                yield f"event: ready\ndata: {json.dumps({'latest_id': latest})}\n\n"

        deadline = time.monotonic() + 20.0
        while True:
            newer = list(
                PublicPublication.objects.filter(is_published=True, id__gt=since_id).order_by("id")[:10]
            )
            for pub in newer:
                since_id = pub.id
                payload = PublicPublicationSerializer(pub, context={"request": request}).data
                yield f"id: {pub.id}\nevent: publication\ndata: {json.dumps(payload, default=str)}\n\n"
            if once or time.monotonic() >= deadline:
                break
            services.wait_for_publication_event(timeout=2.0)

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
