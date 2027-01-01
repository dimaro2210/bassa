"""
Who is a BASSA member.

A matric number of the right shape is never enough: they are easy to guess. The
account is verified at once only when the official student list has that number
with this account's own confirmed email. Everyone else waits for an admin.
"""
from django.db import IntegrityError, transaction
from django.utils import timezone

from audit.models import record
from mailer.service import notify

from .matric import problem_with, tidy
from .models import Membership, StudentProfile, StudentRecord
from .notices import tell, tell_reviewers
from .roster import _name_parts

Status = Membership.Status


class ClaimError(ValueError):
    """The claim cannot be taken, with a reason the person can act on."""


def membership_of(user) -> Membership:
    return Membership.objects.get_or_create(user=user)[0]


def is_member(user) -> bool:
    """Checked by an admin or the student list. Alumni were members and keep member access."""
    if not user or not user.is_authenticated:
        return False
    return Membership.objects.filter(user=user, status__in=(Status.VERIFIED, Status.ALUMNI)).exists()


def list_says(matric: str, email: str, name: str) -> str:
    """What the official student list says about these details: proof, or only a hint for the reviewer."""
    entry = StudentRecord.objects.filter(matric_number=matric).first()
    if entry is None:
        return "NOT_LISTED"
    if entry.email:
        return "MATCH" if entry.email.casefold() == email.casefold() else "OTHER_EMAIL"
    # Classmates know each other's names, so a name alone is not proof.
    listed = _name_parts(entry.full_name)
    return "NAME_ONLY" if len(listed & _name_parts(name)) >= min(2, len(listed)) else "OTHER_NAME"


def claim(user, *, matric, department, level: str) -> Membership:
    """Ask to be recognised as a BASSA member."""
    membership = membership_of(user)
    if membership.status not in (Status.UNVERIFIED, Status.REJECTED):
        raise ClaimError("Your membership is already with us.")
    matric = tidy(matric)
    problem = problem_with(matric, department)
    if problem:
        raise ClaimError(problem)
    if level not in dict(StudentProfile.LEVEL_CHOICES):
        raise ClaimError("Choose your level.")
    try:
        with transaction.atomic():
            StudentProfile.objects.create(
                user=user, matric_number=matric, department=department, level=level, email_verified=True
            )
            proved = list_says(matric, user.email, user.get_full_name()) == "MATCH"
            membership.claimed_matric = matric
            membership.status = Status.VERIFIED if proved else Status.PENDING
            membership.method = Membership.Method.STUDENT_LIST if proved else ""
            membership.reason = ""
            membership.requested_at = timezone.now()
            membership.decided_at = timezone.now() if proved else None
            membership.decided_by = None
            membership.save()
    except IntegrityError as error:
        raise ClaimError(
            "This matric number is already used by another account. If it is yours, tell the Electoral admin or BASSA support."
        ) from error
    if proved:
        record(user, "MEMBERSHIP_VERIFIED", membership, after={"method": "STUDENT_LIST"})
    else:
        tell_reviewers("MEMBERSHIP_REVIEW", f"{user.get_full_name()} asked to be verified as a BASSA member", "/electoral/members")
    return membership


def decide(membership: Membership, status: str, *, by, method=Membership.Method.ADMIN, reason: str = "") -> None:
    """An admin's answer. Refusing frees the matric number, so its real owner can still use it."""
    before = membership.status
    user = membership.user
    with transaction.atomic():
        membership.status = status
        membership.method = method
        membership.reason = reason
        membership.decided_at = timezone.now()
        membership.decided_by = by
        membership.save()
        if status == Status.REJECTED:
            StudentProfile.objects.filter(user=user).delete()
        record(by, "MEMBERSHIP_DECIDED", membership, before={"status": before}, after={"status": status, "method": method})
    good = status != Status.REJECTED
    tell(
        user, "MEMBERSHIP",
        "You are now a verified BASSA member" if good else "Your BASSA membership could not be verified",
        "/settings/details",
    )
    notify(
        "membership", user.email, name=user.first_name or "there", good=good, reason=reason,
        alumni=status == Status.ALUMNI,
    )


def approve_listed(by) -> int:
    """Approve everyone waiting whose matric number, and email or name, are on the official list."""
    approved = 0
    waiting = Membership.objects.filter(status=Status.PENDING).exclude(user=by).select_related("user")
    for membership in waiting:
        says = list_says(membership.claimed_matric, membership.user.email, membership.user.get_full_name())
        if says in ("MATCH", "NAME_ONLY"):
            decide(membership, Status.VERIFIED, by=by, method=Membership.Method.STUDENT_LIST)
            approved += 1
    return approved


def describe(membership: Membership) -> dict:
    """For the person themselves."""
    return {
        "status": membership.status,
        "label": membership.get_status_display(),
        "matric_number": membership.claimed_matric,
        "reason": membership.reason,
        "decided_at": membership.decided_at,
    }
