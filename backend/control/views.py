"""Overview endpoint for the BASSA Control Center."""
from django.contrib.auth import get_user_model
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.roles import admin_branches_for
from audit.models import AuditLog
from blog.models import BlogPost
from elections.models import CandidateApplication, Election
from faculty.models import Announcement
from feedback.models import FeedbackSubmission, OPEN_STATUSES as FEEDBACK_OPEN
from guides.models import Guide
from privacy.models import RemovalRequest, RequestStatus
from publications.models import PublicPublication
from scams.models import SafetyReport, SafetyStatus
from showcase.models import CreativeProfile, StudentProject, SubmissionStatus

from .permissions import IsAnyControlAdmin


@api_view(["GET"])
@permission_classes([IsAnyControlAdmin])
def control_overview(request):
    branches = admin_branches_for(request.user)
    metrics: dict = {}

    if "creative" in branches:
        metrics["creative"] = {
            "blog_posts": BlogPost.objects.count(),
            "announcements": Announcement.objects.filter(is_published=True).count(),
            "guides": Guide.objects.count(),
            "pending_projects": StudentProject.objects.filter(status=SubmissionStatus.PENDING).count(),
            "pending_creatives": CreativeProfile.objects.filter(status=SubmissionStatus.PENDING).count(),
        }

    if "alert" in branches:
        metrics["alert"] = {
            "open_safety_reports": SafetyReport.objects.filter(
                status__in=(SafetyStatus.RECEIVED, SafetyStatus.UNDER_REVIEW)
            ).count(),
            "urgent_safety_reports": SafetyReport.objects.filter(
                status__in=(SafetyStatus.RECEIVED, SafetyStatus.UNDER_REVIEW),
                urgency="URGENT",
            ).count(),
            "open_feedback": FeedbackSubmission.objects.filter(status__in=FEEDBACK_OPEN).count(),
        }

    if "electoral" in branches:
        metrics["electoral"] = {
            "elections": Election.objects.count(),
            "active_voting": Election.objects.filter(voting_open=True).count(),
            "pending_screening": CandidateApplication.objects.filter(screening_status="PENDING").count(),
        }

    if "software" in branches:
        User = get_user_model()
        metrics["software"] = {
            "admin_accounts": User.objects.filter(is_staff=True).count(),
            "publications": PublicPublication.objects.count(),
            "open_privacy_requests": RemovalRequest.objects.filter(
                status__in=(RequestStatus.RECEIVED, RequestStatus.IN_PROGRESS)
            ).count(),
            "audit_events": AuditLog.objects.count(),
        }

    return Response({"branches": branches, "metrics": metrics})
