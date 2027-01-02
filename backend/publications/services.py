"""Services and real-time broadcast signalling for Public Information publications."""
import logging
import threading
from datetime import timedelta
from io import BytesIO
from pathlib import Path

from django.core.files.base import ContentFile
from django.db import transaction
from django.db.models import Prefetch, Q, QuerySet
from django.utils import timezone
from django.utils.text import Truncator
from PIL import Image, ImageOps

from accounts.roles import admin_branches_for, admin_ready
from audit.models import record

from .models import OFFICIAL_TYPES, MediaKind, Mention, PublicationPhoto, PublicPublication
from .tagging import save_mentions, save_tags, update_mentions

MAX_IMAGE_SIDE = 1600
VIDEO_DAYS = 30
VIDEOS_A_DAY = 3

logger = logging.getLogger(__name__)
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


def is_content_manager(user) -> bool:
    """Creative Admins and Super admins."""
    return "creative" in admin_branches_for(user) and admin_ready(user)


def display_name(user) -> str:
    # Usernames are built from matric numbers, so they are never shown.
    return user.get_full_name().strip() or "BASSA member"


def clean_image(upload):
    """
    Shrink a photo for phones and drop its hidden data.

    Phone photos carry the exact place they were taken. Saving a fresh copy
    leaves that out. Animated GIFs are kept as they are.
    """
    if Path(upload.name).suffix.lower() == ".gif":
        return upload
    upload.seek(0)
    with Image.open(upload) as original:
        image = ImageOps.exif_transpose(original)
        image.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
        image = image.convert("RGBA" if image.has_transparency_data else "RGB")
        output = BytesIO()
        image.save(output, "WEBP", quality=85)
    return ContentFile(output.getvalue(), name=f"{Path(upload.name).stem[:60] or 'photo'}.webp")


def delete_publication(publication: PublicPublication, actor) -> None:
    """Remove a post with its photos or video. Removing someone else's is audited."""
    files = [f for f in (publication.image, publication.video, *(p.image for p in publication.photos.all())) if f]
    with transaction.atomic():
        if publication.uploaded_by_id != actor.pk:
            record(actor, "PUBLICATION_DELETED", publication, before={"title": publication.title})
        publication.delete()
        for f in files:
            transaction.on_commit(lambda f=f: f.storage.delete(f.name))
    if publication.uploaded_by_id != actor.pk:
        from mailer.alerts import many_posts_deleted

        many_posts_deleted(actor)


def remove_old_videos() -> int:
    """Students' videos past their last day, with their posts. Run at start-up and when a video is posted."""
    old = PublicPublication.objects.filter(video_until__lte=timezone.now())[:50]
    for publication in old:
        files = [publication.image, publication.video]
        publication.delete()
        for f in filter(None, files):
            try:
                f.storage.delete(f.name)
            except Exception:  # noqa: BLE001 - the post is gone either way
                logger.exception("Could not delete an old video file")
    return len(old)


def videos_today(user) -> int:
    return PublicPublication.objects.filter(
        uploaded_by=user, media_kind=MediaKind.VIDEO, created_at__gt=timezone.now() - timedelta(days=1)
    ).count()


def post_mentions():
    """The people named in the post itself, not in its comments."""
    return Prefetch(
        "mentions",
        queryset=Mention.objects.filter(comment=None).select_related("user__profile"),
        to_attr="named",
    )


def published_publications(publisher_type: str = "", query: str = "", owner=None) -> QuerySet[PublicPublication]:
    """What everyone can see. With `owner`, also the posts that person hid themself."""
    visible = Q(is_published=True)
    if owner is not None and owner.is_authenticated:
        visible |= Q(hidden_by_author=True, uploaded_by=owner)
    visible &= Q(video_until=None) | Q(video_until__gt=timezone.now())
    qs = PublicPublication.objects.filter(visible).select_related("uploaded_by__profile").prefetch_related(
        post_mentions(), "photos"
    )
    if publisher_type == "OFFICIAL":
        qs = qs.filter(publisher_type__in=OFFICIAL_TYPES)
    elif publisher_type:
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
    """Official posts only: a notification for every student post would drown the notices."""
    qs = published_publications("OFFICIAL")
    if since_id > 0:
        return qs.filter(id__gt=since_id).order_by("id")[:limit]
    return qs.order_by("-id")[:limit]


@transaction.atomic
def edit_publication(publication: PublicPublication, text: str) -> None:
    """New words for a post by its author. Only people named for the first time are told."""
    publication.summary = text.strip()
    if publication.auto_title:
        publication.title = title_from(publication.summary, publication.publisher_name)
    publication.edited_at = timezone.now()
    publication.save(update_fields=["summary", "title", "edited_at"])
    save_tags(publication)
    update_mentions(f"{publication.title}\n{publication.summary}", publication)


def title_from(text: str, name: str) -> str:
    """A post without a title needs one for its address and for screen readers."""
    first_line = text.splitlines()[0] if text else ""
    return Truncator(first_line).chars(80) or f"Post by {name}"[:180]


@transaction.atomic
def create_publication(
    *,
    title: str,
    publisher_type: str,
    publisher_name: str,
    media_kind: str,
    uploaded_by,
    summary: str = "",
    photos=(),
    grid: int = 4,
    video=None,
    external_link: str = "",
    location: str = "",
    is_pinned: bool = False,
    auto_title: bool = False,
) -> PublicPublication:
    publication = PublicPublication.objects.create(
        title=title.strip(),
        auto_title=auto_title,
        publisher_type=publisher_type,
        publisher_name=publisher_name.strip(),
        summary=summary.strip(),
        media_kind=media_kind,
        image=clean_image(photos[0]) if photos else "",
        grid=grid,
        video=video if media_kind == MediaKind.VIDEO and video is not None else "",
        video_until=timezone.now() + timedelta(days=VIDEO_DAYS)
        if media_kind == MediaKind.VIDEO and publisher_type not in OFFICIAL_TYPES
        else None,
        location=location.strip(),
        external_link=external_link.strip(),
        is_pinned=is_pinned,
        is_published=True,
        uploaded_by=uploaded_by,
        published_at=timezone.now(),
    )
    for photo in photos[1:]:
        PublicationPhoto.objects.create(publication=publication, image=clean_image(photo))
    save_tags(publication)
    save_mentions(f"{publication.title}\n{publication.summary}", uploaded_by, publication)
    record(
        uploaded_by,
        "PUBLICATION_UPLOADED",
        publication,
        after={"title": publication.title, "publisher_type": publication.publisher_type},
    )
    transaction.on_commit(notify_publication_created)
    return publication
