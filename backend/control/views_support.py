"""The Super admin's answers to account reports and help messages."""
import logging

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.follows import name_of
from accounts.notices import tell
from accounts.roles import SUPER_ADMIN, is_super_admin
from accounts.sessions import revoke_user_sessions
from audit.models import record
from config.services import all_statuses
from mailer.service import notify, send
from support.models import AccountReport, HelpMessage

from .permissions import IsSuperAdmin

logger = logging.getLogger(__name__)
SHOWN = 100
Status = AccountReport.Status
ACTIONS = {"suspend": Status.SUSPENDED, "warn": Status.WARNED, "dismiss": Status.DISMISSED}


def _handle(user) -> str | None:
    return getattr(getattr(user, "profile", None), "handle", None)


def _report(report) -> dict:
    return {
        "id": report.pk,
        "person_id": report.person_id,
        "person": name_of(report.person),
        "person_handle": _handle(report.person),
        "person_active": report.person.is_active,
        "reporter": name_of(report.reporter) if report.reporter else "Deleted account",
        "reporter_handle": _handle(report.reporter) if report.reporter else None,
        "reason": report.get_reason_display(),
        "details": report.details,
        "post": {"slug": report.post.slug, "title": report.post.title} if report.post else None,
        "status": report.status,
        "status_label": report.get_status_display(),
        "note": report.note,
        "handled_by": name_of(report.handled_by) if report.handled_by else "",
        "handled_at": report.handled_at,
        "created_at": report.created_at,
    }


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def reports(request):
    """?show=open or closed"""
    rows = AccountReport.objects.select_related("person__profile", "reporter__profile", "post", "handled_by")
    closed = request.query_params.get("show") == "closed"
    rows = rows.exclude(status=Status.OPEN).order_by("-handled_at") if closed else rows.filter(status=Status.OPEN).order_by("id")
    return Response(
        {"open": AccountReport.objects.filter(status=Status.OPEN).count(), "results": [_report(r) for r in rows[:SHOWN]]}
    )


@api_view(["POST"])
@permission_classes([IsSuperAdmin])
def decide_report(request, pk: int):
    """{"action": "suspend" | "warn" | "dismiss", "note": "..."}. Closes every open report about that person."""
    report = get_object_or_404(AccountReport.objects.select_related("person"), pk=pk, status=Status.OPEN)
    person = report.person
    outcome = ACTIONS.get(request.data.get("action"))
    note = str(request.data.get("note", "")).strip()[:300]
    if outcome is None:
        return Response({"detail": "Choose suspend, warn or dismiss."}, status=status.HTTP_400_BAD_REQUEST)
    if person.pk == request.user.pk:
        return Response({"detail": "Another Super admin must handle a report about you."}, status=status.HTTP_403_FORBIDDEN)
    if outcome != Status.DISMISSED and len(note) < 3:
        return Response({"detail": "Write what you will tell them."}, status=status.HTTP_400_BAD_REQUEST)
    if outcome == Status.SUSPENDED and is_super_admin(person) and not request.user.is_superuser:
        return Response({"detail": "Only the technical team can suspend a Super admin."}, status=status.HTTP_403_FORBIDDEN)

    with transaction.atomic():
        together = list(AccountReport.objects.select_related("reporter").filter(person=person, status=Status.OPEN))
        AccountReport.objects.filter(pk__in=[r.pk for r in together]).update(
            status=outcome, note=note, handled_by=request.user, handled_at=timezone.now()
        )
        if outcome == Status.SUSPENDED:
            person.is_active = False
            person.save(update_fields=["is_active"])
        record(request.user, "REPORT_HANDLED", report, after={"outcome": outcome, "reports": len(together)})
    if outcome == Status.SUSPENDED:
        revoke_user_sessions(person.pk)
        notify("account_status", person.email, name=person.first_name or "there", active=False, when=timezone.localtime(), reason=note)
    elif outcome == Status.WARNED:
        tell(person, "WARNING", f"A warning from BASSA: {note}", "/help")
    for other in together:
        if other.reporter and other.reporter.is_active:
            # Not the outcome: what happens to an account is between that person and BASSA.
            tell(other.reporter, "REPORT_HANDLED", "An admin has looked at the account you reported. Thank you", "/help")
    report.refresh_from_db()
    return Response(_report(report))


@api_view(["POST"])
@permission_classes([IsSuperAdmin])
def let_back_in(request, pk: int):
    """Undo a suspension from the Handled list. Guests are not on the Students page."""
    report = get_object_or_404(AccountReport.objects.select_related("person"), pk=pk, status=Status.SUSPENDED)
    person = report.person
    if is_super_admin_role(person) and not request.user.is_superuser:
        return Response({"detail": "Only the technical team can let a Super admin back in."}, status=status.HTTP_403_FORBIDDEN)
    if not person.is_active:
        person.is_active = True
        person.save(update_fields=["is_active"])
        record(request.user, "STUDENT_REINSTATED", person)
        notify("account_status", person.email, name=person.first_name or "there", active=True, when=timezone.localtime(), reason="")
    return Response(_report(report))


def is_super_admin_role(user) -> bool:
    """is_super_admin(), which says no for a suspended account."""
    return user.is_superuser or user.groups.filter(name=SUPER_ADMIN).exists()


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def connections(request):
    """Tries photo storage, email and the cache now."""
    return Response({"results": all_statuses()})


def _help(message) -> dict:
    return {
        "id": message.pk,
        "name": message.name,
        "email": message.email,
        "handle": _handle(message.user) if message.user else None,
        "topic": message.get_topic_display(),
        "message": message.message,
        "reply": message.reply,
        "replied_by": name_of(message.replied_by) if message.replied_by else "",
        "replied_at": message.replied_at,
        "created_at": message.created_at,
    }


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def help_messages(request):
    """?show=open or closed"""
    rows = HelpMessage.objects.select_related("user__profile", "replied_by")
    closed = request.query_params.get("show") == "closed"
    rows = rows.exclude(replied_at=None).order_by("-replied_at") if closed else rows.filter(replied_at=None).order_by("id")
    return Response(
        {"open": HelpMessage.objects.filter(replied_at=None).count(), "results": [_help(m) for m in rows[:SHOWN]]}
    )


@api_view(["POST"])
@permission_classes([IsSuperAdmin])
def answer_help(request, pk: int):
    message = get_object_or_404(HelpMessage.objects.select_related("user"), pk=pk, replied_at=None)
    reply = str(request.data.get("reply", "")).strip()[:2000]
    if len(reply) < 2:
        return Response({"detail": "Write a reply."}, status=status.HTTP_400_BAD_REQUEST)
    emailed = True
    try:
        send("help_reply", message.email, name=message.name.split()[0], question=message.message, reply=reply)
    except Exception:
        logger.exception("Could not email a help reply")
        emailed = False
        if message.user is None:
            # A visitor has no other way to read it, so it stays open.
            return Response(
                {"detail": "The email could not be sent, and they have no account to read it in. Try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
    message.reply, message.replied_by, message.replied_at = reply, request.user, timezone.now()
    message.save()
    if message.user:
        tell(message.user, "HELP_REPLY", "BASSA replied to your message", "/help#mine")
    record(request.user, "HELP_ANSWERED", message)
    return Response({**_help(message), "emailed": emailed})
