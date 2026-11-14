"""
Guide rules: the content workflow (blueprint 6.6), the publish gate (6.5),
verification and staleness.
"""
from datetime import timedelta

from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Count, Q, QuerySet
from django.utils import timezone

from audit.models import record
from content import workflow
from content.workflow import WorkflowError, can_edit, can_publish  # noqa: F401

from .models import (
    STALE_AFTER_DAYS,
    VERIFIED_WITHIN_DAYS_TO_PUBLISH,
    ContentStatus,
    Guide,
    GuideVerification,
    HelpfulVote,
)


def publish_problems(guide: Guide) -> list[str]:
    """Blueprint 6.5 publish gate. Empty list means the guide may be published."""
    problems = []
    if guide.owner_id is None:
        problems.append("Set an owner who will keep this guide correct.")
    cutoff = timezone.now() - timedelta(days=VERIFIED_WITHIN_DAYS_TO_PUBLISH)
    if guide.last_verified_at is None or guide.last_verified_at < cutoff:
        problems.append(f"Verify the guide against the live portal (within the last {VERIFIED_WITHIN_DAYS_TO_PUBLISH} days).")
    steps = list(guide.steps.all())
    if not steps:
        problems.append("Add at least one step.")
    missing_alt = [str(i + 1) for i, step in enumerate(steps) if step.screenshot and not step.screenshot_alt.strip()]
    if missing_alt:
        problems.append(f"Add alt text to the screenshot in step {', '.join(missing_alt)}.")
    return problems


def transition(guide: Guide, to: str, actor) -> Guide:
    """Every guide status change goes through here (shared rules in content.workflow)."""
    return workflow.transition(guide, to, actor, publish_problems, "GUIDE_STATUS_CHANGED")


@transaction.atomic
def mark_verified(guide: Guide, actor, note: str = "") -> Guide:
    """D5 'Mark verified today'. Owner or moderator only."""
    if not (can_publish(actor) or (actor.is_authenticated and guide.owner_id == actor.pk)):
        raise WorkflowError("Only the guide's owner or a moderator can verify it.")
    now = timezone.now()
    GuideVerification.objects.create(guide=guide, verified_by=actor, verified_at=now, note=note)
    guide.last_verified_at = now
    guide.stale_notified_at = None
    guide.save(update_fields=["last_verified_at", "stale_notified_at", "updated_at"])
    record(actor, "GUIDE_VERIFIED", guide, after={"verified_at": now.isoformat()})
    return guide


# ---------- Public reads ----------

def published_guides(query: str = "", category: str = "") -> QuerySet[Guide]:
    guides = Guide.objects.filter(status=ContentStatus.PUBLISHED).select_related("owner").annotate(
        step_count=Count("steps", distinct=True)
    )
    if category:
        guides = guides.filter(category=category)
    if query:
        guides = guides.filter(
            Q(title__icontains=query) | Q(summary__icontains=query) | Q(steps__body__icontains=query)
        ).distinct()
    return guides


def searchable_guides(query: str) -> QuerySet[Guide]:
    """For site search: published and verified within 180 days."""
    return published_guides(query).filter(last_verified_at__gte=Guide.searchable_cutoff())


def get_published_guide(slug: str) -> Guide | None:
    return (
        Guide.objects.filter(slug=slug, status=ContentStatus.PUBLISHED)
        .select_related("owner")
        .prefetch_related("steps")
        .first()
    )


def record_vote(guide: Guide, helpful: bool) -> HelpfulVote:
    return HelpfulVote.objects.create(guide=guide, helpful=helpful)


# ---------- Daily job ----------

def notify_stale_owners(now=None) -> int:
    """Email each owner once when a published guide passes 90 days without verification."""
    now = now or timezone.now()
    cutoff = now - timedelta(days=STALE_AFTER_DAYS)
    stale = list(
        Guide.objects.filter(status=ContentStatus.PUBLISHED, last_verified_at__lt=cutoff, stale_notified_at__isnull=True)
        .select_related("owner")
    )
    for guide in stale:
        if guide.owner and guide.owner.email:
            send_mail(
                subject=f"Bassa: please re-check the guide \"{guide.title}\"",
                message=(
                    f"The guide \"{guide.title}\" was last verified on {guide.last_verified_at:%d %B %Y}. "
                    "Students now see a 'Needs re-check' badge. Check each step against the live portal, "
                    "update anything that changed, then use 'Mark verified today' in the admin. After 180 "
                    "days without verification the guide disappears from search."
                ),
                from_email=None,
                recipient_list=[guide.owner.email],
            )
    Guide.objects.filter(pk__in=[g.pk for g in stale]).update(stale_notified_at=now)
    return len(stale)
