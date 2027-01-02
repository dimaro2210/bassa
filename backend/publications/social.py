"""
Likes, comments and saves on publications.

Everyone can read the numbers and comments. Taking part needs an account, so
each person counts once. Saves are private to the person who made them.
"""
from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, Max
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from accounts.access import Public
from accounts.models import UserProfile
from audit.models import record

from . import services
from .models import PublicationComment, PublicationLike, PublicationSave, PublicationView, PublicPublication
from .tagging import save_mentions

COMMENTS_PER_PAGE = 20
# The most recent posts whose numbers are pushed to open pages.
LIVE_POSTS = 200


class ReactionThrottle(UserRateThrottle):
    scope = "publication_reaction"


class CommentThrottle(UserRateThrottle):
    scope = "publication_comment"


def live_counts(ids=None) -> dict[int, dict]:
    """Public numbers for each published post, keyed by its id."""
    if ids is None:
        ids = list(
            PublicPublication.objects.filter(is_published=True).order_by("-id").values_list("id", flat=True)[:LIVE_POSTS]
        )
    likes = dict(
        PublicationLike.objects.filter(publication_id__in=ids)
        .values_list("publication_id")
        .annotate(n=Count("id"))
    )
    comments = {
        pk: (n, last)
        for pk, n, last in PublicationComment.objects.filter(publication_id__in=ids)
        .order_by()
        .values_list("publication_id")
        .annotate(n=Count("id"), last=Max("id"))
    }
    return {
        pk: {
            "id": pk,
            "like_count": likes.get(pk, 0),
            "comment_count": comments.get(pk, (0, 0))[0],
            "last_comment_id": comments.get(pk, (0, 0))[1],
        }
        for pk in ids
    }


def live_counts_at(seq: int) -> dict[int, dict]:
    """live_counts, worked out once per change instead of once per open page."""
    key = f"bassa:pub-social:{seq}"
    counts = cache.get(key)
    if counts is None:
        counts = live_counts()
        # Short, so a server that missed the change signal still catches up.
        cache.set(key, counts, 5)
    return counts


def social_context(publications, request) -> dict:
    """Serializer context holding the numbers for these posts and this person's own marks."""
    ids = [publication.pk for publication in publications]
    user = getattr(request, "user", None)
    liked, saved, views = set(), set(), {}
    if user is not None and user.is_authenticated:
        mine = {"user": user, "publication_id__in": ids}
        liked = set(PublicationLike.objects.filter(**mine).values_list("publication_id", flat=True))
        saved = set(PublicationSave.objects.filter(**mine).values_list("publication_id", flat=True))
        own = [publication.pk for publication in publications if publication.uploaded_by_id == user.pk]
        if own:
            views = dict(
                PublicationView.objects.filter(publication_id__in=own).values_list("publication_id").annotate(n=Count("id"))
            )
    social = {pk: {**counts, "liked": pk in liked, "saved": pk in saved} for pk, counts in live_counts(ids).items()}
    return {"request": request, "social": social, "views": views}


def social_state(publication, request) -> dict:
    return social_context([publication], request)["social"][publication.pk]


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def mark_seen_posts(request):
    """The posts that were on this person's screen. Each counts once for each person."""
    ids = request.data.get("ids")
    if not isinstance(ids, list) or len(ids) > 50 or not all(type(pk) is int and 0 < pk < 2**63 for pk in ids):
        return Response({"detail": "Send up to 50 post ids."}, status=status.HTTP_400_BAD_REQUEST)
    seen = PublicPublication.objects.filter(pk__in=ids, is_published=True).exclude(uploaded_by=request.user)
    PublicationView.objects.bulk_create(
        [PublicationView(publication_id=pk, user=request.user) for pk in seen.values_list("pk", flat=True)],
        ignore_conflicts=True,
    )
    return Response(status=status.HTTP_204_NO_CONTENT)


def _published(slug: str) -> PublicPublication:
    return get_object_or_404(PublicPublication, slug=slug, is_published=True)


def _set_mark(request, slug: str, model, field: str) -> Response:
    """Set rather than toggle, so a repeated or late tap can never flip the answer."""
    SessionAuthentication().enforce_csrf(request)
    wanted = request.data.get(field)
    if not isinstance(wanted, bool):
        return Response({"detail": f"Send {field} as true or false."}, status=status.HTTP_400_BAD_REQUEST)
    publication = _published(slug)
    if wanted:
        model.objects.get_or_create(publication=publication, user=request.user)
    else:
        model.objects.filter(publication=publication, user=request.user).delete()
    return Response(social_state(publication, request))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@throttle_classes([ReactionThrottle])
def set_like(request, slug: str):
    return _set_mark(request, slug, PublicationLike, "liked")


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@throttle_classes([ReactionThrottle])
def set_save(request, slug: str):
    return _set_mark(request, slug, PublicationSave, "saved")


class CommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_avatar_url = serializers.SerializerMethodField()
    author_handle = serializers.SerializerMethodField()
    mentions = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = PublicationComment
        fields = ["id", "author_name", "author_avatar_url", "author_handle", "mentions", "body", "created_at", "can_delete"]

    def get_author_name(self, obj) -> str:
        return services.display_name(obj.author)

    def get_author_handle(self, obj) -> str | None:
        return getattr(getattr(obj.author, "profile", None), "handle", None)

    def get_mentions(self, obj) -> list[str]:
        from .serializers import handles_of

        return handles_of(obj.mentions.all())

    def get_author_avatar_url(self, obj) -> str | None:
        try:
            avatar = obj.author.profile.avatar
        except UserProfile.DoesNotExist:
            return None
        return self.context["request"].build_absolute_uri(avatar.url) if avatar else None

    def get_can_delete(self, obj) -> bool:
        # Asked once per page of comments, not once per comment.
        user = self.context["request"].user
        if "is_manager" not in self.context:
            self.context["is_manager"] = services.is_content_manager(user)
        return self.context["is_manager"] or (user.is_authenticated and obj.author_id == user.pk)


def can_delete(user, comment: PublicationComment) -> bool:
    return user.is_authenticated and (comment.author_id == user.pk or services.is_content_manager(user))


class NewCommentSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=500, trim_whitespace=True)


@api_view(["GET"])
@permission_classes([Public])
def list_comments(request, slug: str):
    """Newest first. ?before=<id> gives the next older page."""
    comments = _published(slug).comments.select_related("author__profile").prefetch_related("mentions__user__profile")
    try:
        before = int(request.query_params.get("before", "0"))
    except ValueError:
        before = 0
    if before > 0:
        comments = comments.filter(id__lt=before)
    page = list(comments[: COMMENTS_PER_PAGE + 1])
    return Response(
        {
            "results": CommentSerializer(page[:COMMENTS_PER_PAGE], many=True, context={"request": request}).data,
            "has_more": len(page) > COMMENTS_PER_PAGE,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@throttle_classes([CommentThrottle])
def add_comment(request, slug: str):
    SessionAuthentication().enforce_csrf(request)
    publication = _published(slug)
    serializer = NewCommentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    with transaction.atomic():
        comment = PublicationComment.objects.create(
            publication=publication, author=request.user, body=serializer.validated_data["body"]
        )
        save_mentions(comment.body, request.user, publication, comment)
    return Response(
        {
            "comment": CommentSerializer(comment, context={"request": request}).data,
            "social": social_state(publication, request),
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def delete_comment(request, pk: int):
    """The author can remove their own comment; content managers can remove any."""
    SessionAuthentication().enforce_csrf(request)
    comment = get_object_or_404(PublicationComment.objects.select_related("publication"), pk=pk)
    if not can_delete(request.user, comment):
        return Response({"detail": "You can only delete your own comments."}, status=status.HTTP_403_FORBIDDEN)
    if comment.author_id != request.user.pk:
        record(request.user, "PUBLICATION_COMMENT_REMOVED", comment, before={"author_id": comment.author_id})
    comment.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
