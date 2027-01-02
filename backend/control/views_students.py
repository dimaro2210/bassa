"""Super admin: how many people use the site, and the accounts behind the numbers."""
import logging
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.activity import ONLINE_WINDOW
from accounts.handles import ASSOCIATION_USERNAME
from accounts.models import Membership, StudentProfile
from accounts.roles import SUPER_ADMIN, admin_accounts
from accounts.sessions import revoke_user_sessions
from audit.models import record
from faculty.models import Department
from mailer.service import notify
from publications.models import OFFICIAL_TYPES, PublicationComment, PublicPublication

from .permissions import IsSuperAdmin

PAGE_SIZE = 25
logger = logging.getLogger(__name__)


# Said they are BASSA: checked, waiting, or now alumni.
IS_BASSA = Q(student_profile__isnull=False) | Q(membership__status__in=(Membership.Status.VERIFIED, Membership.Status.ALUMNI))


def _students():
    """
    Everyone who signed up, BASSA and Non-BASSA, including those with an admin role on
    the same account. Not Super admins: only the technical team may suspend one. Nor
    BASSA's own profile, nor accounts made only for an admin.
    """
    supers = admin_accounts().filter(Q(is_superuser=True) | Q(groups__name=SUPER_ADMIN))
    only_admins = admin_accounts().filter(student_profile=None, membership=None)
    return (
        get_user_model()
        .objects.exclude(username=ASSOCIATION_USERNAME)
        .exclude(pk__in=supers.values("pk"))
        .exclude(pk__in=only_admins.values("pk"))
    )


def student_totals() -> dict:
    now = timezone.now()
    today = timezone.localtime(now).replace(hour=0, minute=0, second=0, microsecond=0)
    week = today - timedelta(days=6)
    return _students().aggregate(
        total=Count("pk"),
        bassa=Count("pk", filter=IS_BASSA),
        non_bassa=Count("pk", filter=~IS_BASSA),
        new_today=Count("pk", filter=Q(date_joined__gte=today)),
        new_this_week=Count("pk", filter=Q(date_joined__gte=week)),
        online_now=Count("pk", filter=Q(activity__last_seen__gte=now - ONLINE_WINDOW)),
        active_today=Count("pk", filter=Q(activity__last_seen__gte=today)),
        active_this_week=Count("pk", filter=Q(activity__last_seen__gte=week)),
        email_not_verified=Count("pk", filter=Q(student_profile__email_verified=False)),
        suspended=Count("pk", filter=Q(is_active=False)),
    )


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def student_numbers(request):
    profiles = StudentProfile.objects.filter(user__in=_students())
    levels = dict(StudentProfile.LEVEL_CHOICES)
    return Response(
        {
            **student_totals(),
            "departments": [
                {"name": row["department__name"] or "Not set", "count": row["n"]}
                for row in profiles.values("department__name").annotate(n=Count("pk")).order_by("-n", "department__name")
            ],
            "levels": [
                {"name": levels.get(row["level"], row["level"]), "count": row["n"]}
                for row in profiles.values("level").annotate(n=Count("pk")).order_by("level")
            ],
        }
    )


def _with_counts(students):
    def count_of(model, field):
        rows = model.objects.filter(**{field: OuterRef("pk")}).order_by().values(field).annotate(n=Count("pk"))
        return Coalesce(Subquery(rows.values("n")), 0)

    return students.select_related("student_profile__department", "activity", "membership").annotate(
        post_count=count_of(PublicPublication, "uploaded_by"),
        comment_count=count_of(PublicationComment, "author"),
    )


def _row(user) -> dict:
    profile = getattr(user, "student_profile", None)
    membership = getattr(user, "membership", None)
    seen = getattr(user, "activity", None)
    return {
        "id": user.pk,
        "name": user.get_full_name() or "No name",
        "email": user.email,
        "kind": "BASSA" if profile and (membership is None or membership.status == Membership.Status.UNVERIFIED) else membership.get_status_display() if membership else "Non-BASSA",
        "matric_number": profile.matric_number if profile else "",
        "department": profile.department.name if profile and profile.department else "",
        "level": profile.level if profile else "",
        # Nobody else gets an account without first confirming their email.
        "email_verified": profile.email_verified if profile else True,
        "is_active": user.is_active,
        "date_joined": user.date_joined,
        "last_seen": seen.last_seen if seen else None,
        "is_online": bool(seen and seen.last_seen >= timezone.now() - ONLINE_WINDOW),
        "post_count": user.post_count,
        "comment_count": user.comment_count,
    }


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def student_list(request):
    """?q= name, email or matric number, ?show= bassa, non_bassa, online, new, unverified or suspended, ?department= id, ?page="""
    params = request.query_params
    students = _students()
    for word in params.get("q", "").split():
        students = students.filter(
            Q(first_name__icontains=word)
            | Q(last_name__icontains=word)
            | Q(email__icontains=word)
            | Q(student_profile__matric_number__icontains=word)
        )
    now = timezone.now()
    shows = {
        "bassa": IS_BASSA,
        "non_bassa": ~IS_BASSA,
        "online": Q(activity__last_seen__gte=now - ONLINE_WINDOW),
        "new": Q(date_joined__gte=now - timedelta(days=7)),
        "unverified": Q(student_profile__email_verified=False),
        "suspended": Q(is_active=False),
    }
    if params.get("show") in shows:
        students = students.filter(shows[params["show"]])
    if params.get("department", "").isdigit():
        students = students.filter(student_profile__department_id=params["department"])
    page = max(1, int(params["page"])) if params.get("page", "").isdigit() else 1
    total = students.count()
    start = (page - 1) * PAGE_SIZE
    rows = _with_counts(students).order_by("-date_joined", "-pk")[start : start + PAGE_SIZE]
    return Response(
        {
            "total": total,
            "page": page,
            "pages": max(1, -(-total // PAGE_SIZE)),
            "departments": list(Department.objects.values("id", "name")),
            "results": [_row(user) for user in rows],
        }
    )


def _delete_account(request, person) -> Response:
    """For good, with everything they posted. Kept when it would change an election or leave an admin out."""
    if admin_accounts().filter(pk=person.pk).exists():
        return Response({"detail": "This person is an admin. Remove their admin role first."}, status=400)
    if person.election_votes.exists() or person.electoral_applications.exists():
        return Response({"detail": "This person has voted or stood in an election, so the account must stay. Suspend it instead."}, status=400)
    profile = getattr(person, "profile", None)
    files = [f for f in (profile and profile.avatar, profile and profile.cover_image) if f]
    revoke_user_sessions(person.pk)
    with transaction.atomic():
        record(request.user, "ACCOUNT_DELETED", person)
        for post in PublicPublication.objects.filter(uploaded_by=person).exclude(publisher_type__in=OFFICIAL_TYPES):
            files += [f for f in (post.image, post.video, *(p.image for p in post.photos.all())) if f]
            post.delete()
        person.delete()
    for file in files:
        try:
            file.storage.delete(file.name)
        except Exception:  # noqa: BLE001 - the account is gone either way
            logger.exception("Could not delete a file of a deleted account")
    return Response(status=204)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsSuperAdmin])
def student_detail(request, pk: int):
    """One account with what it posted in public. PATCH is_active suspends it or lets it back in. DELETE removes it."""
    student = get_object_or_404(_with_counts(_students()), pk=pk)
    if request.method == "DELETE":
        SessionAuthentication().enforce_csrf(request)
        return _delete_account(request, student)
    if request.method == "PATCH":
        SessionAuthentication().enforce_csrf(request)
        active = request.data.get("is_active")
        if not isinstance(active, bool):
            return Response({"detail": "Send is_active as true or false."}, status=400)
        if active != student.is_active:
            student.is_active = active
            student.save(update_fields=["is_active"])
            if not active:
                revoke_user_sessions(student.pk)
            record(request.user, "STUDENT_REINSTATED" if active else "STUDENT_SUSPENDED", student)
            notify(
                "account_status", student.email, name=student.first_name or "student", active=active,
                when=timezone.localtime(), reason=str(request.data.get("reason", "")).strip()[:300],
            )
    return Response(
        {
            **_row(student),
            "posts": [
                {"title": p.title, "slug": p.slug, "is_published": p.is_published, "published_at": p.published_at}
                for p in PublicPublication.objects.filter(uploaded_by=student).order_by("-published_at")[:10]
            ],
            "comments": [
                {"body": c.body, "post_title": c.publication.title, "post_slug": c.publication.slug, "created_at": c.created_at}
                for c in PublicationComment.objects.filter(author=student).select_related("publication")[:10]
            ],
        }
    )
