"""Queries and confidential safety-report business rules for Safety Alert."""
import re
import secrets

from django.db import transaction
from django.db.models import QuerySet
from django.utils import timezone

from accounts.roles import ALERT_ADMIN, active_admins
from audit.models import record
from mailer.service import notify

from .models import FeeSchedule, PaymentChannel, RedFlag, SafetyReport, SafetyStatus, SafetyUrgency

# Unambiguous 32-character alphabet (skips 0, O, 1, I) so IDs are easy to read aloud.
ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
ALERT_PREFIX = "ALERT"
_ID_BODY = re.compile(rf"^[{ALPHABET}]{{8}}$")


class AlertTrackingIdError(RuntimeError):
    pass


def _encode(chunk: bytes) -> str:
    return "".join(ALPHABET[byte % len(ALPHABET)] for byte in chunk)


def new_alert_tracking_id() -> str:
    """Random, never sequential, so nobody can guess another student's report ID."""
    for _ in range(5):
        raw = secrets.token_bytes(8)
        candidate = f"{ALERT_PREFIX}-{_encode(raw[:4])}-{_encode(raw[4:])}"
        if not SafetyReport.objects.filter(tracking_id=candidate).exists():
            return candidate
    raise AlertTrackingIdError("Could not generate a unique safety report tracking ID.")


def normalise_alert_tracking_id(text: str) -> str | None:
    """Accept 'alert-7k3m-9qx2', '7K3M9QX2', or with spaces. Return canonical form or None."""
    body = re.sub(r"[^A-Za-z0-9]", "", text or "").upper()
    if body.startswith(ALERT_PREFIX):
        body = body[len(ALERT_PREFIX) :]
    if not _ID_BODY.match(body):
        return None
    return f"{ALERT_PREFIX}-{body[:4]}-{body[4:]}"


@transaction.atomic
def submit_safety_report(
    *,
    category: str,
    urgency: str,
    accused_role: str,
    description: str,
    is_anonymous: bool,
    location_or_department: str = "",
    contact_name: str = "",
    contact_email: str = "",
    contact_phone: str = "",
    user=None,
) -> SafetyReport:
    if is_anonymous:
        # Store zero identifying details when the student chooses anonymity.
        contact_name, contact_email, contact_phone, user = "", "", "", None
    report = SafetyReport.objects.create(
        tracking_id=new_alert_tracking_id(),
        category=category,
        urgency=urgency,
        accused_role=accused_role,
        location_or_department=location_or_department.strip()[:160],
        description=description.strip(),
        is_anonymous=is_anonymous,
        contact_name=contact_name.strip()[:120],
        contact_email=contact_email.strip(),
        contact_phone=contact_phone.strip()[:40],
        submitter=user if getattr(user, "is_authenticated", False) else None,
        created_at=timezone.now(),
    )
    if report.urgency == SafetyUrgency.URGENT:
        # The code only. What it says never leaves the site.
        notify(
            "urgent_report",
            *active_admins(ALERT_ADMIN).exclude(email="").values_list("email", flat=True),
            code=report.tracking_id,
        )
    return report


def find_report_by_tracking_id(text: str) -> SafetyReport | None:
    tracking_id = normalise_alert_tracking_id(text)
    if tracking_id is None:
        return None
    return SafetyReport.objects.filter(tracking_id=tracking_id).first()


def record_report_status_change(report: SafetyReport, old_status: str, actor) -> None:
    """Audit status changes only — never write report details or identity into logs."""
    if report.status == old_status:
        return
    if report.status == SafetyStatus.ACTION_TAKEN and report.responded_at is None:
        report.responded_at = timezone.now()
        report.save(update_fields=["responded_at"])
    record(
        actor,
        "SAFETY_REPORT_STATUS_CHANGED",
        report,
        before={"status": old_status},
        after={"status": report.status},
    )


def current_fee_schedule() -> FeeSchedule | None:
    return FeeSchedule.objects.filter(is_current=True).prefetch_related("fees").first()


def published_channels() -> QuerySet[PaymentChannel]:
    return PaymentChannel.objects.filter(is_published=True)


def red_flags() -> QuerySet[RedFlag]:
    return RedFlag.objects.all()
