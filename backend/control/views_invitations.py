"""The Super admin invites people who already have an account, or anyone by email."""
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import AdminInvitation
from accounts.roles import admin_accounts
from audit.models import record
from mailer.service import notify

from .permissions import IsSuperAdmin
from .views_admins import TECHNICAL_ONLY

INVITATION_LASTS = timedelta(days=7)


def _row(invitation) -> dict:
    return {
        "id": invitation.pk,
        "name": invitation.user.get_full_name() if invitation.user else "",
        "email": invitation.email,
        "role": invitation.get_role_display(),
        "has_account": invitation.user_id is not None,
        "created_at": invitation.created_at,
        "expires_at": invitation.expires_at,
    }


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def find_people(request):
    """Accounts that could be invited, by name, @name, email or matric number."""
    words = request.query_params.get("q", "").split()
    if len("".join(words)) < 2:
        return Response({"results": []})
    people = (
        get_user_model().objects.filter(is_active=True).exclude(email="").exclude(pk__in=admin_accounts().values("pk"))
    )
    for word in words:
        people = people.filter(
            Q(first_name__icontains=word)
            | Q(last_name__icontains=word)
            | Q(email__icontains=word)
            | Q(profile__handle__icontains=word.lstrip("@"))
            | Q(student_profile__matric_number__icontains=word)
        )
    rows = people.select_related("profile").order_by("first_name", "last_name", "pk")[:8]

    def avatar(user):
        profile = getattr(user, "profile", None)
        return request.build_absolute_uri(profile.avatar.url) if profile and profile.avatar else None

    return Response(
        {
            "results": [
                {"id": u.pk, "name": u.get_full_name() or "BASSA member", "email": u.email, "avatar_url": avatar(u)}
                for u in rows
            ]
        }
    )


@api_view(["GET", "POST"])
@permission_classes([IsSuperAdmin])
def invitations(request):
    if request.method == "GET":
        waiting = AdminInvitation.objects.waiting().select_related("user")
        return Response({"results": [_row(i) for i in waiting]})

    role = str(request.data.get("role", "")).strip().upper()
    if role not in AdminInvitation.Role.values:
        return Response({"detail": "Choose what they will look after."}, status=status.HTTP_400_BAD_REQUEST)
    if role == AdminInvitation.Role.SUPER_ADMIN and not request.user.is_superuser:
        return Response({"detail": TECHNICAL_ONLY}, status=status.HTTP_403_FORBIDDEN)

    accounts = get_user_model().objects.filter(is_active=True)
    if request.data.get("user"):
        person = accounts.filter(pk=request.data["user"]).exclude(email="").first() if str(request.data["user"]).isdigit() else None
        if person is None:
            return Response({"detail": "That account was not found."}, status=status.HTTP_400_BAD_REQUEST)
        email = person.email.lower()
    else:
        email = str(request.data.get("email", "")).strip().lower()
        try:
            validate_email(email)
        except ValidationError:
            return Response({"detail": "Choose a person, or enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)
        person = accounts.filter(email__iexact=email).first()
    if person and admin_accounts().filter(pk=person.pk).exists():
        return Response(
            {"detail": "They are already an admin. Change their role in the list instead."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # A new invitation replaces one still waiting.
    for old in AdminInvitation.objects.waiting().filter(email__iexact=email):
        old.close(AdminInvitation.Outcome.CANCELLED)
    invitation = AdminInvitation.objects.create(
        email=email, user=person, role=role, invited_by=request.user, expires_at=timezone.now() + INVITATION_LASTS
    )
    record(request.user, "ADMIN_INVITED", invitation, after={"email": email, "role": role})
    notify(
        "admin_invite", email,
        name=(person.first_name if person else "") or "there",
        role=invitation.get_role_display(),
        does=invitation.does,
        has_account=person is not None,
        days=INVITATION_LASTS.days,
        link=f"{settings.SITE_URL}/invitation" if person else f"{settings.SITE_URL}/login?next=%2Finvitation",
    )
    return Response(_row(invitation), status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsSuperAdmin])
def cancel_invitation(request, pk: int):
    invitation = get_object_or_404(AdminInvitation.objects.waiting(), pk=pk)
    if invitation.role == AdminInvitation.Role.SUPER_ADMIN and not request.user.is_superuser:
        return Response({"detail": TECHNICAL_ONLY}, status=status.HTTP_403_FORBIDDEN)
    invitation.close(AdminInvitation.Outcome.CANCELLED)
    record(request.user, "ADMIN_INVITE_CANCELLED", invitation, before={"email": invitation.email, "role": invitation.role})
    return Response(status=status.HTTP_204_NO_CONTENT)
