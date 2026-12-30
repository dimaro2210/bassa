"""Services and real-time broadcast signalling for Public Information publications."""
import threading

from django.db import transaction
from django.db.models import Q, QuerySet
from django.utils import timezone

from audit.models import record

from .models import MediaKind, PublicPublication

_publication_condition = threading.Condition()


def notify_publication_created() -> None:
    """Wake all waiting SSE notification streams locally and across Redis."""
    from config.realtime import notify_realtime

    notify_realtime()
    with _publication_condition:
        _publication_condition.notify_all()


def wait_for_publication_event(timeout: float = 2.0) -> None:
    """Block briefly until a new publication is announced or timeout elapses."""
    with _publication_condition:
        _publication_condition.wait(timeout=timeout)


def published_publications(publisher_type: str = "", query: str = "") -> QuerySet[PublicPublication]:
    qs = PublicPublication.objects.filter(is_published=True)
    if publisher_type:
        qs = qs.filter(publisher_type=publisher_type)
    cleaned_q = (query or "").strip()
    if cleaned_q:
        qs = qs.filter(
            Q(title__icontains=cleaned_q)
            | Q(publisher_name__icontains=cleaned_q)
            | Q(summary__icontains=cleaned_q)
        )
    return qs


def latest_publications_since(since_id: int, limit: int = 12) -> QuerySet[PublicPublication]:
    qs = PublicPublication.objects.filter(is_published=True)
    if since_id > 0:
        return qs.filter(id__gt=since_id).order_by("id")[:limit]
    return qs.order_by("-id")[:limit]


@transaction.atomic
def create_publication(
    *,
    title: str,
    publisher_type: str,
    publisher_name: str,
    media_kind: str,
    uploaded_by,
    summary: str = "",
    image=None,
    video=None,
    external_link: str = "",
    is_pinned: bool = False,
) -> PublicPublication:
    publication = PublicPublication.objects.create(
        title=title.strip(),
        publisher_type=publisher_type,
        publisher_name=publisher_name.strip(),
        summary=summary.strip(),
        media_kind=media_kind,
        image=image if media_kind == MediaKind.IMAGE and image is not None else "",
        video=video if media_kind == MediaKind.VIDEO and video is not None else "",
        external_link=external_link.strip(),
        is_pinned=is_pinned,
        is_published=True,
        uploaded_by=uploaded_by,
        published_at=timezone.now(),
    )
    record(
        uploaded_by,
        "PUBLICATION_UPLOADED",
        publication,
        after={"title": publication.title, "publisher_type": publication.publisher_type},
    )
    transaction.on_commit(notify_publication_created)
    return publication
