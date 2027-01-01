"""Alert Admin Control Center endpoints (Safety Reports, Student Voice Feedback, Scam Awareness)."""
from decimal import Decimal, InvalidOperation

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.roles import ALERT_ADMIN
from audit.models import record
from feedback import services as feedback_services
from feedback.models import FeedbackSubmission, Status as FeedbackStatus
from scams import services as scam_services
from scams.models import (
    Fee,
    FeeSchedule,
    PaymentChannel,
    RedFlag,
    SafetyReport,
    SafetyStatus,
)

from .permissions import require_branch

IsAlertAdmin = require_branch("alert")


def _is_alert_admin(user) -> bool:
    return user.groups.filter(name=ALERT_ADMIN).exists()


def _serialize_safety_report(r: SafetyReport, locked: bool = False) -> dict:
    """`locked` leaves out what an anonymous report says until it is opened on the record."""
    locked = locked and r.is_anonymous
    return {
        "locked": locked,
        "id": r.pk,
        "tracking_id": r.tracking_id,
        "category": r.category,
        "category_label": r.get_category_display(),
        "urgency": r.urgency,
        "urgency_label": r.get_urgency_display(),
        "accused_role": r.accused_role,
        "accused_role_label": r.get_accused_role_display(),
        "location_or_department": r.location_or_department,
        "description": "" if locked else r.description,
        "is_anonymous": r.is_anonymous,
        "contact_name": r.contact_name,
        "contact_email": r.contact_email,
        "contact_phone": r.contact_phone,
        "status": r.status,
        "status_label": r.get_status_display(),
        "public_response": r.public_response,
        "internal_notes": "" if locked else r.internal_notes,
        "assigned_to_name": (r.assigned_to.get_full_name() or r.assigned_to.email) if r.assigned_to else None,
        "created_at": r.created_at,
        "updated_at": r.updated_at,
        "responded_at": r.responded_at,
    }


def _serialize_feedback(f: FeedbackSubmission) -> dict:
    return {
        "id": f.pk,
        "tracking_id": f.tracking_id,
        "category": f.category,
        "category_label": f.get_category_display(),
        "message": f.message,
        "reference": f.reference,
        "is_anonymous": f.is_anonymous,
        "contact_name": f.contact_name,
        "contact_email": f.contact_email,
        "status": f.status,
        "status_label": f.get_status_display(),
        "public_response": f.public_response,
        "internal_notes": f.internal_notes,
        "is_overdue": f.is_overdue,
        "response_due_by": f.response_due_by,
        "created_at": f.created_at,
        "updated_at": f.updated_at,
    }


@api_view(["GET"])
@permission_classes([IsAlertAdmin])
def alert_safety_reports(request):
    locked = not _is_alert_admin(request.user)
    reports = SafetyReport.objects.select_related("assigned_to").order_by("-created_at")
    return Response(
        {
            "statuses": [{"value": v, "label": l} for v, l in SafetyStatus.choices],
            "results": [_serialize_safety_report(r, locked) for r in reports],
        }
    )


@api_view(["POST"])
@permission_classes([IsAlertAdmin])
def alert_open_safety_report(request, pk: int):
    """Read an anonymous report. Everyone but the Alert Admins leaves a record of doing so."""
    SessionAuthentication().enforce_csrf(request)
    report = get_object_or_404(SafetyReport.objects.select_related("assigned_to"), pk=pk)
    if report.is_anonymous and not _is_alert_admin(request.user):
        record(request.user, "ANONYMOUS_REPORT_OPENED", report)
    return Response(_serialize_safety_report(report))


@api_view(["PATCH"])
@permission_classes([IsAlertAdmin])
def alert_safety_report_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    report = get_object_or_404(SafetyReport, pk=pk)
    old_status = report.status

    next_status = request.data.get("status", report.status)
    public_response = str(request.data.get("public_response", report.public_response))
    internal_notes = str(request.data.get("internal_notes", report.internal_notes))

    if next_status not in SafetyStatus.values:
        return Response({"detail": "Invalid status value."}, status=400)
    if next_status == SafetyStatus.ACTION_TAKEN and not public_response.strip():
        return Response({"detail": "Write a public response before marking this report as Action taken."}, status=400)

    report.status = next_status
    report.public_response = public_response
    report.internal_notes = internal_notes
    if request.data.get("assign_to_me"):
        report.assigned_to = request.user
    report.save()
    scam_services.record_report_status_change(report, old_status, request.user)
    return Response(_serialize_safety_report(report, not _is_alert_admin(request.user)))


@api_view(["GET"])
@permission_classes([IsAlertAdmin])
def alert_feedback_list(request):
    items = FeedbackSubmission.objects.select_related("assigned_to").order_by("-created_at")
    return Response(
        {
            "statuses": [{"value": v, "label": l} for v, l in FeedbackStatus.choices],
            "results": [_serialize_feedback(i) for i in items],
        }
    )


@api_view(["PATCH"])
@permission_classes([IsAlertAdmin])
def alert_feedback_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    item = get_object_or_404(FeedbackSubmission, pk=pk)
    old_status = item.status

    next_status = request.data.get("status", item.status)
    public_response = str(request.data.get("public_response", item.public_response))
    internal_notes = str(request.data.get("internal_notes", item.internal_notes))

    if next_status not in FeedbackStatus.values:
        return Response({"detail": "Invalid status value."}, status=400)
    if next_status == FeedbackStatus.RESPONDED and not public_response.strip():
        return Response({"detail": "Write a public response before marking this submission as Responded."}, status=400)

    item.status = next_status
    item.public_response = public_response
    item.internal_notes = internal_notes
    if request.data.get("assign_to_me"):
        item.assigned_to = request.user
    item.save()
    feedback_services.record_status_change(item, old_status, request.user)
    return Response(_serialize_feedback(item))


@api_view(["GET"])
@permission_classes([IsAlertAdmin])
def alert_scams_overview(request):
    schedule = scam_services.current_fee_schedule()
    return Response(
        {
            "schedule": {
                "id": schedule.pk,
                "session_label": schedule.session_label,
                "effective_date": schedule.effective_date,
                "source": schedule.source,
                "verified_by": schedule.verified_by,
                "last_verified": schedule.last_verified,
                "is_sample": schedule.is_sample,
                "fees": [
                    {
                        "id": f.pk,
                        "name": f.name,
                        "applies_to": f.applies_to,
                        "amount_naira": str(f.amount_naira),
                        "notes": f.notes,
                    }
                    for f in schedule.fees.all()
                ],
            }
            if schedule
            else None,
            "red_flags": [
                {"id": rf.pk, "title": rf.title, "explanation": rf.explanation, "display_order": rf.display_order}
                for rf in RedFlag.objects.all()
            ],
            "channels": [
                {
                    "id": c.pk,
                    "name": c.name,
                    "description": c.description,
                    "url": c.url,
                    "is_published": c.is_published,
                }
                for c in PaymentChannel.objects.all()
            ],
        }
    )


@api_view(["POST", "DELETE"])
@permission_classes([IsAlertAdmin])
def alert_red_flags(request, pk: int | None = None):
    SessionAuthentication().enforce_csrf(request)
    if request.method == "DELETE" and pk is not None:
        get_object_or_404(RedFlag, pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    title = str(request.data.get("title", "")).strip()
    explanation = str(request.data.get("explanation", "")).strip()
    if not title or not explanation:
        return Response({"detail": "Red flag title and explanation are required."}, status=400)
    rf = RedFlag.objects.create(title=title[:200], explanation=explanation)
    return Response({"id": rf.pk, "title": rf.title, "explanation": rf.explanation}, status=201)


@api_view(["POST", "DELETE"])
@permission_classes([IsAlertAdmin])
def alert_channels(request, pk: int | None = None):
    SessionAuthentication().enforce_csrf(request)
    if request.method == "DELETE" and pk is not None:
        get_object_or_404(PaymentChannel, pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    name = str(request.data.get("name", "")).strip()
    description = str(request.data.get("description", "")).strip()
    url = str(request.data.get("url", "")).strip()
    if not name or not description:
        return Response({"detail": "Channel name and description are required."}, status=400)
    ch = PaymentChannel.objects.create(name=name[:200], description=description, url=url, is_published=True)
    return Response({"id": ch.pk, "name": ch.name, "description": ch.description, "url": ch.url, "is_published": ch.is_published}, status=201)


@api_view(["POST", "DELETE"])
@permission_classes([IsAlertAdmin])
def alert_fee_items(request, pk: int | None = None):
    SessionAuthentication().enforce_csrf(request)
    if request.method == "DELETE" and pk is not None:
        get_object_or_404(Fee, pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    schedule = FeeSchedule.objects.filter(is_current=True).first()
    if schedule is None:
        return Response({"detail": "No active fee schedule exists yet."}, status=400)
    name = str(request.data.get("name", "")).strip()
    applies_to = str(request.data.get("applies_to", "All students")).strip()
    notes = str(request.data.get("notes", "")).strip()
    try:
        amount = Decimal(str(request.data.get("amount_naira", "0")))
    except (InvalidOperation, ValueError):
        return Response({"detail": "Enter a valid Naira amount."}, status=400)
    if not name:
        return Response({"detail": "Fee name is required."}, status=400)
    fee = Fee.objects.create(schedule=schedule, name=name[:200], applies_to=applies_to[:200], amount_naira=amount, notes=notes[:300])
    return Response(
        {"id": fee.pk, "name": fee.name, "applies_to": fee.applies_to, "amount_naira": str(fee.amount_naira), "notes": fee.notes},
        status=201,
    )
