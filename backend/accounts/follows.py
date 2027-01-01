"""Following people, and telling someone they have a new follower or a profile visit."""
from datetime import timedelta

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from .access import SignedIn
from .handles import ASSOCIATION, ASSOCIATION_USERNAME, association_account, avatar_link
from .models import Follow, Notice, ProfileView, UserProfile

PEOPLE_LIMIT = 200
# Opening the same profile again within a day is the same visit.
VISIT_GAP = timedelta(hours=24)
VISITS_SHOWN = timedelta(days=7)


class FollowThrottle(UserRateThrottle):
    scope = "follow"


def name_of(user) -> str:
    # Usernames are built from matric numbers, so they are never shown.
    return user.get_full_name().strip() or "BASSA member"


def find_person(handle: str):
    if handle.lower() == ASSOCIATION:
        association_account()
    return get_object_or_404(
        UserProfile.objects.select_related("user__student_profile__department"),
        handle=handle.lower(),
        user__is_active=True,
    )


def followed_ids(user) -> set[int]:
    if user is None or not user.is_authenticated:
        return set()
    return set(Follow.objects.filter(follower=user).values_list("followed_id", flat=True))


def follows_association(user) -> bool:
    return bool(user and user.is_authenticated) and Follow.objects.filter(
        follower=user, followed__username=ASSOCIATION_USERNAME
    ).exists()


def counts_for(user) -> dict:
    return {
        "follower_count": Follow.objects.filter(followed=user, follower__is_active=True).count(),
        "following_count": Follow.objects.filter(follower=user, followed__is_active=True).count(),
    }


@api_view(["POST"])
@permission_classes([SignedIn])
@throttle_classes([FollowThrottle])
def set_follow(request, handle: str):
    """Set rather than toggle, so a repeated or late tap can never flip the answer."""
    wanted = request.data.get("following")
    if not isinstance(wanted, bool):
        return Response({"detail": "Send following as true or false."}, status=status.HTTP_400_BAD_REQUEST)
    person = find_person(handle).user
    if person.pk == request.user.pk:
        return Response({"detail": "You cannot follow yourself."}, status=status.HTTP_400_BAD_REQUEST)
    if wanted:
        Follow.objects.get_or_create(follower=request.user, followed=person)
    else:
        Follow.objects.filter(follower=request.user, followed=person).delete()
    return Response({"is_following": wanted, **counts_for(person)})


def _people(request, user_ids) -> Response:
    """Names and photos only, in the order given."""
    mine = followed_ids(request.user)
    profiles = {
        p.user_id: p
        for p in UserProfile.objects.filter(
            user_id__in=user_ids, user__is_active=True, handle__isnull=False
        ).select_related("user")
    }
    return Response(
        {
            "results": [
                {
                    "handle": p.handle,
                    "name": name_of(p.user),
                    "avatar_url": avatar_link(request, p),
                    "is_following": p.user_id in mine,
                    "is_me": p.user_id == request.user.pk,
                }
                for p in (profiles[pk] for pk in user_ids if pk in profiles)
            ]
        }
    )


@api_view(["GET"])
@permission_classes([SignedIn])
def followers(request, handle: str):
    rows = Follow.objects.filter(followed=find_person(handle).user, follower__is_active=True)
    return _people(request, list(rows.values_list("follower_id", flat=True)[:PEOPLE_LIMIT]))


@api_view(["GET"])
@permission_classes([SignedIn])
def following(request, handle: str):
    rows = Follow.objects.filter(follower=find_person(handle).user, followed__is_active=True)
    return _people(request, list(rows.values_list("followed_id", flat=True)[:PEOPLE_LIMIT]))


def record_visit(person, visitor) -> None:
    """Remember that someone opened this profile. Who it was is never shown."""
    if person.pk == visitor.pk:
        return
    now = timezone.now()
    visit, created = ProfileView.objects.get_or_create(person=person, visitor=visitor, defaults={"seen_at": now})
    if not created and now - visit.seen_at > VISIT_GAP:
        ProfileView.objects.filter(pk=visit.pk).update(seen_at=now, is_read=False)


def _recent_visits(user):
    return ProfileView.objects.filter(person=user, seen_at__gte=timezone.now() - VISITS_SHOWN)


def _new_followers(user):
    return Follow.objects.filter(followed=user, follower__is_active=True)


def unread_people(user) -> int:
    """Invitations and new followers, plus one for any number of new profile visits."""
    if not user or not user.is_authenticated:
        return 0
    from .invitations import open_invitations

    visits = _recent_visits(user).filter(is_read=False).exists()
    return (
        _new_followers(user).filter(is_read=False).count()
        + int(visits)
        + open_invitations(user).filter(is_read=False).count()
        + Notice.objects.filter(user=user, is_read=False).count()
    )


@api_view(["GET", "POST"])
@permission_classes([SignedIn])
def notices(request):
    """Admin invitations, who followed me, and how many people opened my profile this week. POST marks them as read."""
    from .invitations import describe, open_invitations
    from .notices import SHOWN
    from .notices import describe as notices_text

    user = request.user
    if request.method == "POST":
        open_invitations(user).update(is_read=True)
        Notice.objects.filter(user=user, is_read=False).update(is_read=True)
        Follow.objects.filter(followed=user, is_read=False).update(is_read=True)
        ProfileView.objects.filter(person=user, is_read=False).update(is_read=True)
    visits = _recent_visits(user)
    latest = visits.order_by("-seen_at").first()
    rows = _new_followers(user).select_related("follower__profile")[:10]
    return Response(
        {
            "unread": unread_people(user),
            "notices": [notices_text(n) for n in Notice.objects.filter(user=user)[:SHOWN]],
            "invitations": [describe(i) for i in open_invitations(user).select_related("invited_by")],
            "visits": latest
            and {
                "count": visits.count(),
                "last_at": latest.seen_at,
                "is_read": not visits.filter(is_read=False).exists(),
            },
            "followers": [
                {
                    "id": row.pk,
                    "name": name_of(row.follower),
                    "handle": getattr(getattr(row.follower, "profile", None), "handle", None),
                    "is_read": row.is_read,
                    "created_at": row.created_at,
                }
                for row in rows
            ],
        }
    )
