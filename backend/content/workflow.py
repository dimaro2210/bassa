"""
Content workflow shared by portal guides and blog posts (blueprint 6.6).

    DRAFT -> IN_REVIEW -> PUBLISHED -> ARCHIVED
    IN_REVIEW -> DRAFT (changes requested), ARCHIVED -> DRAFT (reopen)

Creative Admins and Super admins do every move. Every move goes through transition(), which also runs the
content type's own publish checks and writes the audit log.
"""
from collections.abc import Callable

from django.db import models, transaction
from django.utils import timezone

from accounts.roles import CREATIVE_ADMIN, EDITOR, MODERATOR, is_super_admin
from audit.models import record


class ContentStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    IN_REVIEW = "IN_REVIEW", "In review"
    PUBLISHED = "PUBLISHED", "Published"
    ARCHIVED = "ARCHIVED", "Archived"


class WorkflowError(ValueError):
    """An illegal or blocked workflow move. The message is safe to show to staff."""


def _has_role(user, *roles: str) -> bool:
    if not user or not user.is_authenticated:
        return False
    return is_super_admin(user) or user.groups.filter(name__in=roles).exists()


def can_publish(user) -> bool:
    return _has_role(user, CREATIVE_ADMIN, MODERATOR)


def can_edit(user) -> bool:
    return _has_role(user, CREATIVE_ADMIN, EDITOR, MODERATOR)


ALLOWED_MOVES = {
    (ContentStatus.DRAFT, ContentStatus.IN_REVIEW): can_edit,
    (ContentStatus.IN_REVIEW, ContentStatus.DRAFT): can_publish,
    (ContentStatus.IN_REVIEW, ContentStatus.PUBLISHED): can_publish,
    (ContentStatus.PUBLISHED, ContentStatus.ARCHIVED): can_publish,
    (ContentStatus.ARCHIVED, ContentStatus.DRAFT): can_publish,
}


@transaction.atomic
def transition(obj, to: str, actor, publish_problems: Callable[[object], list[str]], action: str):
    """
    Move a guide or post to a new status. The model needs `status` and
    `published_at` fields. Raises WorkflowError for illegal moves, missing
    permission or failed publish checks.
    """
    obj = type(obj).objects.select_for_update().get(pk=obj.pk)
    rule = ALLOWED_MOVES.get((obj.status, to))
    if rule is None:
        raise WorkflowError(
            f"Cannot move from {ContentStatus(obj.status).label} to {ContentStatus(to).label}."
        )
    if not rule(actor):
        raise WorkflowError("You do not have permission to make this change.")
    if to == ContentStatus.PUBLISHED:
        problems = publish_problems(obj)
        if problems:
            raise WorkflowError("Cannot publish yet: " + " ".join(problems))
        obj.published_at = timezone.now()
    before = obj.status
    obj.status = to
    obj.save(update_fields=["status", "published_at", "updated_at"])
    record(actor, action, obj, before={"status": before}, after={"status": to})
    return obj
