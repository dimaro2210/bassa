"""#tags and @mentions in posts and comments."""
import re

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from accounts.access import Public
from accounts.handles import ASSOCIATION, ASSOCIATION_LOGO
from accounts.models import UserProfile

from .models import OFFICIAL_TYPES, Hashtag, Mention, PublicPublication

# Not inside a word, an email address or a web address. Kept the same as RichText.tsx.
TAG = re.compile(r"(?<![\w&/#@.])#(\w{2,50})")
MENTION = re.compile(r"(?<![\w&/#@.])@(\w{3,30})", re.ASCII)
MAX_TAGS = 30
MAX_MENTIONS = 20


def find_tags(text: str) -> list[str]:
    """Unique tags in order, in small letters. "#2027" alone is a number, not a tag."""
    tags = dict.fromkeys(tag.lower() for tag in TAG.findall(text) if any(c.isalpha() for c in tag))
    return list(tags)[:MAX_TAGS]


def find_mentions(text: str) -> list[str]:
    return list(dict.fromkeys(name.lower() for name in MENTION.findall(text)))[:MAX_MENTIONS]


def save_tags(publication: PublicPublication) -> None:
    names = find_tags(f"{publication.title}\n{publication.summary}")
    Hashtag.objects.bulk_create([Hashtag(name=name) for name in names], ignore_conflicts=True)
    publication.tags.set(Hashtag.objects.filter(name__in=names))


def save_mentions(text: str, actor, publication: PublicPublication, comment=None) -> None:
    """Tell each person once. Naming yourself links but does not notify."""
    people = get_user_model().objects.filter(profile__handle__in=find_mentions(text), is_active=True)
    Mention.objects.bulk_create(
        Mention(user=person, actor=actor, publication=publication, comment=comment, is_read=person.pk == getattr(actor, "pk", None))
        for person in people
    )


def update_mentions(text: str, publication: PublicPublication) -> None:
    """After an edit: forget the people no longer named, and tell the new ones."""
    names = find_mentions(text)
    before = publication.mentions.filter(comment=None).select_related("user__profile")
    kept = set()
    for mention in before:
        handle = getattr(getattr(mention.user, "profile", None), "handle", None)
        if handle in names:
            kept.add(handle)
        else:
            mention.delete()
    save_mentions(" ".join(f"@{name}" for name in names if name not in kept), publication.uploaded_by, publication)


def unread_mentions(user) -> int:
    if not user or not user.is_authenticated:
        return 0
    return _visible(user).filter(is_read=False).count()


def _visible(user):
    return Mention.objects.filter(user=user, publication__is_published=True).exclude(actor=user)


class SuggestionThrottle(UserRateThrottle):
    scope = "suggestions"


@api_view(["GET"])
@permission_classes([IsAuthenticated])
@throttle_classes([SuggestionThrottle])
def suggest_people(request):
    """People to mention, by name or @name. Signed-in members only; never a matric number or email."""
    query = request.query_params.get("q", "").strip().lower()
    if len(query) < 2:
        return Response({"results": []})
    match = Q()
    for word in query.split():
        match &= Q(handle__startswith=word) | Q(user__first_name__istartswith=word) | Q(user__last_name__istartswith=word)
    rows = (
        UserProfile.objects.filter(match, user__is_active=True, handle__isnull=False)
        .exclude(Q(user=request.user) | Q(handle=ASSOCIATION))
        .select_related("user")
        .order_by("handle")[:6]
    )
    results = [
        {
            "value": row.handle,
            "label": row.user.get_full_name() or "BASSA member",
            "avatar_url": request.build_absolute_uri(row.avatar.url) if row.avatar else None,
        }
        for row in rows
    ]
    if ASSOCIATION.startswith(query):
        results.insert(0, {"value": ASSOCIATION, "label": "BASSA", "avatar_url": request.build_absolute_uri(ASSOCIATION_LOGO)})
    return Response({"results": results[:6]})


@api_view(["GET"])
@permission_classes([Public])
@throttle_classes([SuggestionThrottle])
def suggest_tags(request):
    """Tags already in use, most used first."""
    query = request.query_params.get("q", "").strip().lower()
    rows = (
        Hashtag.objects.filter(name__startswith=query)
        .annotate(n=Count("publications", filter=Q(publications__is_published=True)))
        .filter(n__gt=0)
        .order_by("-n", "name")[:6]
    )
    return Response(
        {"results": [{"value": t.name, "label": "1 post" if t.n == 1 else f"{t.n} posts", "avatar_url": None} for t in rows]}
    )


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def my_mentions(request):
    """Who mentioned me. POST marks them all as read."""
    from rest_framework.authentication import SessionAuthentication

    from . import services

    mentions = _visible(request.user)
    if request.method == "POST":
        SessionAuthentication().enforce_csrf(request)
        mentions.filter(is_read=False).update(is_read=True)
    rows = mentions.select_related("actor", "publication", "comment")[:10]
    return Response(
        {
            "unread": mentions.filter(is_read=False).count(),
            "results": [
                {
                    "id": m.pk,
                    # An official post speaks for a body, not for the admin who typed it.
                    "by": m.publication.publisher_name
                    if m.comment is None
                    else services.display_name(m.actor) if m.actor else "BASSA member",
                    "in_comment": m.comment_id is not None,
                    "text": (m.comment.body if m.comment else m.publication.summary or m.publication.title)[:140],
                    "slug": m.publication.slug,
                    "is_read": m.is_read,
                    "created_at": m.created_at,
                }
                for m in rows
            ],
        }
    )


def posts_by(items, handle: str):
    """One person's posts. Official ones are left out: they are not that person's own words."""
    handle = handle.lower()
    if handle == ASSOCIATION:
        return items.filter(publisher_type__in=OFFICIAL_TYPES)
    return items.filter(uploaded_by__profile__handle=handle).exclude(publisher_type__in=OFFICIAL_TYPES)
