import secrets

from django.utils import timezone

from accounts.roles import active_admins
from audit.models import record
from mailer.service import notify
from feedback.services import ALPHABET

from .models import RemovalRequest, RequestStatus


def new_reference() -> str:
    """Like BASSA-P-7K3M9Q: random, never sequential."""
    for _ in range(5):
        body = "".join(ALPHABET[b % len(ALPHABET)] for b in secrets.token_bytes(6))
        reference = f"BASSA-P-{body}"
        if not RemovalRequest.objects.filter(reference=reference).exists():
            return reference
    raise RuntimeError("Could not generate a unique reference.")


def create_request(full_name: str, email: str, relationship: str, details: str) -> RemovalRequest:
    request = RemovalRequest.objects.create(
        reference=new_reference(),
        full_name=full_name.strip(),
        email=email.strip(),
        relationship=relationship,
        details=details.strip(),
    )
    admins = list(
        active_admins().exclude(email="").values_list("email", flat=True)
    )
    # The email names the reference only; the details stay in the admin panel.
    notify("privacy_request", *admins, reference=request.reference)
    return request


def record_status_change(request_obj: RemovalRequest, old_status: str, actor) -> None:
    if request_obj.status == old_status:
        return
    if request_obj.status in (RequestStatus.DONE, RequestStatus.DECLINED) and request_obj.completed_at is None:
        request_obj.completed_at = timezone.now()
        request_obj.handled_by = actor
        request_obj.save(update_fields=["completed_at", "handled_by"])
    record(actor, "PRIVACY_REQUEST_STATUS_CHANGED", request_obj, before={"status": old_status},
           after={"status": request_obj.status})
