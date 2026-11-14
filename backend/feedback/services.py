"""
Student Voice business rules (blueprint 6.2 to 6.4).
"""
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from accounts.roles import MODERATOR
from audit.models import record

from .models import OPEN_STATUSES, FeedbackSubmission, Status

# No 0, O, 1 or I, so IDs are easy to read aloud and type. 32 characters, so
# every random byte maps to one character with no bias (256 = 8 x 32).
ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
PREFIX = "BASSA"
_ID_BODY = re.compile(rf"^[{ALPHABET}]{{8}}$")


class TrackingIdError(RuntimeError):
    pass


def _encode(chunk: bytes) -> str:
    return "".join(ALPHABET[byte % len(ALPHABET)] for byte in chunk)


def new_tracking_id() -> str:
    """Random, never sequential, so nobody can guess another student's ID."""
    for _ in range(5):
        raw = secrets.token_bytes(8)
        candidate = f"{PREFIX}-{_encode(raw[:4])}-{_encode(raw[4:])}"
        if not FeedbackSubmission.objects.filter(tracking_id=candidate).exists():
            return candidate
    raise TrackingIdError("Could not generate a unique tracking ID.")


def normalise_tracking_id(text: str) -> str | None:
    """Accept 'bassa-7k3m-9qx2', '7K3M9QX2' or with spaces. Return the canonical form or None."""
    body = re.sub(r"[^A-Za-z0-9]", "", text or "").upper()
    if body.startswith(PREFIX):
        body = body[len(PREFIX):]
    if not _ID_BODY.match(body):
        return None
    return f"{PREFIX}-{body[:4]}-{body[4:]}"


def target_hours(category: str) -> int:
    return settings.FEEDBACK_TARGET_HOURS.get(category, 120)


@transaction.atomic
def submit(category: str, message: str, is_anonymous: bool, contact_name: str = "",
           contact_email: str = "", reference: str = "", user=None) -> FeedbackSubmission:
    now = timezone.now()
    if is_anonymous:
        # Store nothing that identifies the student.
        contact_name, contact_email, user = "", "", None
    return FeedbackSubmission.objects.create(
        tracking_id=new_tracking_id(),
        category=category,
        message=message.strip(),
        reference=reference.strip()[:40],
        is_anonymous=is_anonymous,
        contact_name=contact_name.strip(),
        contact_email=contact_email.strip(),
        submitter=user if getattr(user, "is_authenticated", False) else None,
        created_at=now,
        response_due_by=now + timedelta(hours=target_hours(category)),
    )


def find_by_tracking_id(text: str) -> FeedbackSubmission | None:
    tracking_id = normalise_tracking_id(text)
    if tracking_id is None:
        return None
    return FeedbackSubmission.objects.filter(tracking_id=tracking_id).first()


def record_status_change(submission: FeedbackSubmission, old_status: str, actor) -> None:
    """Called when a moderator saves a new status. Logs status only, never the message."""
    if submission.status == old_status:
        return
    if submission.status == Status.RESPONDED and submission.responded_at is None:
        submission.responded_at = timezone.now()
        submission.save(update_fields=["responded_at"])
    record(actor, "FEEDBACK_STATUS_CHANGED", submission, before={"status": old_status},
           after={"status": submission.status})


def notify_overdue(now=None) -> int:
    """
    Daily job (blueprint 6.3): find open submissions past their deadline that
    have not been reported yet, email moderators and super admins once, and
    return how many were found.
    """
    from django.contrib.auth import get_user_model

    now = now or timezone.now()
    overdue = list(
        FeedbackSubmission.objects.filter(
            status__in=OPEN_STATUSES, response_due_by__lt=now, overdue_notified_at__isnull=True
        ).order_by("response_due_by")
    )
    if not overdue:
        return 0

    User = get_user_model()
    recipients = sorted({
        u.email for u in User.objects.filter(is_active=True).exclude(email="")
        if u.is_superuser or u.groups.filter(name=MODERATOR).exists()
    })
    lines = [f"- {s.tracking_id} ({s.get_category_display()}), due {s.response_due_by:%d %b %Y %H:%M}" for s in overdue]
    if recipients:
        send_mail(
            subject=f"Bassa: {len(overdue)} Student Voice submission(s) overdue",
            message="These submissions are past their response target:\n\n" + "\n".join(lines)
            + "\n\nOpen the feedback queue in the admin to respond.",
            from_email=None,
            recipient_list=recipients,
        )
    FeedbackSubmission.objects.filter(pk__in=[s.pk for s in overdue]).update(overdue_notified_at=now)
    return len(overdue)
