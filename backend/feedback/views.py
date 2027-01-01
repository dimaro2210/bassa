"""
Student Voice API.

* POST /api/feedback/          submit (S15); 5 per hour per IP
* POST /api/feedback/status/   check status by tracking ID (S17); 10 per 10 minutes per IP

The status check uses POST so tracking IDs never appear in URLs or server
access logs. Every attempt counts toward the limit, including wrong IDs.
"""
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from accounts.access import Public

from . import services
from .serializers import StatusRequestSerializer, StatusSerializer, SubmitSerializer

NOT_FOUND = "No record found for this tracking ID. Check it and try again."


class _PerIpThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class SubmitThrottle(_PerIpThrottle):
    scope = "feedback_submit"


class StatusThrottle(_PerIpThrottle):
    """Blueprint 6.4: 10 checks per 10 minutes per IP address."""

    scope = "feedback_status"

    def get_rate(self):
        return "10/600s"

    def parse_rate(self, rate):
        return 10, 600


@api_view(["POST"])
@permission_classes([Public])
@parser_classes([MultiPartParser, FormParser, JSONParser])
@throttle_classes([SubmitThrottle])
def submit(request):
    SessionAuthentication().enforce_csrf(request)
    serializer = SubmitSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    submission = services.submit(
        category=data["category"],
        message=data["message"],
        is_anonymous=data["is_anonymous"],
        contact_name=data["contact_name"],
        contact_email=data["contact_email"],
        reference=data["reference"],
        user=request.user,
        title=data.get("title", ""),
        image=data.get("image"),
        share_to_blog=data.get("share_to_blog", False),
    )
    return Response(
        {
            "tracking_id": submission.tracking_id,
            "category": submission.category,
            "category_label": submission.get_category_display(),
            "target_hours": services.target_hours(submission.category),
            "response_due_by": submission.response_due_by,
            "image_url": request.build_absolute_uri(submission.image.url) if submission.image else None,
            "shared_to_blog": submission.share_to_blog,
            "blog_slug": submission.blog_post.slug if submission.blog_post else None,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([StatusThrottle])
def check_status(request):
    serializer = StatusRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    submission = services.find_by_tracking_id(serializer.validated_data["tracking_id"])
    if submission is None:
        # Same message whether the ID is malformed or simply unknown.
        return Response({"detail": NOT_FOUND}, status=status.HTTP_404_NOT_FOUND)
    return Response(StatusSerializer(submission).data)
