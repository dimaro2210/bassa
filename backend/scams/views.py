from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from accounts.access import Public

from . import services
from .serializers import (
    FeeScheduleSerializer,
    PaymentChannelSerializer,
    RedFlagSerializer,
    SafetyReportStatusRequestSerializer,
    SafetyReportStatusSerializer,
    SafetyReportSubmitSerializer,
)

REPORT_NOT_FOUND = "No safety report found for this tracking ID. Check it and try again."


class _PerIpThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class AlertSubmitThrottle(_PerIpThrottle):
    scope = "safety_report_submit"

    def get_rate(self):
        return "10/hour"

    def parse_rate(self, rate):
        return 10, 3600


class AlertStatusThrottle(_PerIpThrottle):
    scope = "safety_report_status"

    def get_rate(self):
        return "10/600s"

    def parse_rate(self, rate):
        return 10, 600


@ensure_csrf_cookie
@api_view(["GET"])
@permission_classes([Public])
def scam_awareness(request):
    """Official fee schedule, channels, and red flags for the Safety Alert page."""
    schedule = services.current_fee_schedule()
    return Response(
        {
            "schedule": FeeScheduleSerializer(schedule).data if schedule else None,
            "channels": PaymentChannelSerializer(services.published_channels(), many=True).data,
            "red_flags": RedFlagSerializer(services.red_flags(), many=True).data,
        }
    )


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([AlertSubmitThrottle])
def submit_safety_report(request):
    """Submit a confidential safety, bullying, extortion, or harassment complaint."""
    SessionAuthentication().enforce_csrf(request)
    serializer = SafetyReportSubmitSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    report = services.submit_safety_report(
        category=data["category"],
        urgency=data["urgency"],
        accused_role=data["accused_role"],
        location_or_department=data["location_or_department"],
        description=data["description"],
        is_anonymous=data["is_anonymous"],
        contact_name=data["contact_name"],
        contact_email=data["contact_email"],
        contact_phone=data["contact_phone"],
        user=request.user,
    )
    return Response(
        {
            "tracking_id": report.tracking_id,
            "category": report.category,
            "category_label": report.get_category_display(),
            "urgency": report.urgency,
            "urgency_label": report.get_urgency_display(),
            "created_at": report.created_at,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([AlertStatusThrottle])
def check_safety_report_status(request):
    """Look up a safety report status by tracking ID using POST so IDs stay out of URLs."""
    serializer = SafetyReportStatusRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    report = services.find_report_by_tracking_id(serializer.validated_data["tracking_id"])
    if report is None:
        return Response({"detail": REPORT_NOT_FOUND}, status=status.HTTP_404_NOT_FOUND)
    return Response(SafetyReportStatusSerializer(report).data)
