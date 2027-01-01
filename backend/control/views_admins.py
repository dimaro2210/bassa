"""
Where a Super admin manages the other admins. New ones are invited
(views_invitations.py). Only the first Super admin is made here with a temporary
password, by the technical team, for a site that has nobody to invite yet.

Only the technical team (a Django superuser) can create a Super admin or change
one, so a Super admin cannot lock out another or hand out full control.
"""
import logging
import secrets
import string

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import AdminAccountMeta, AdminInvitation
from accounts.roles import (
    ADMIN_GROUPS,
    ALERT_ADMIN,
    CREATIVE_ADMIN,
    ELECTORAL_ADMIN,
    SUPER_ADMIN,
    admin_accounts,
    admin_branches_for,
)
from accounts.sessions import revoke_user_sessions
from audit.models import record
from mailer.alerts import admin_changed
from mailer.models import AdminDevice
from mailer.service import send

from .permissions import IsSuperAdmin

logger = logging.getLogger(__name__)

BRANCH_GROUP_MAP = {
    "CREATIVE_ADMIN": CREATIVE_ADMIN,
    "ALERT_ADMIN": ALERT_ADMIN,
    "ELECTORAL_ADMIN": ELECTORAL_ADMIN,
    "SUPER_ADMIN": SUPER_ADMIN,
}

BRANCH_DEFAULT_TITLES = {
    "CREATIVE_ADMIN": "Creative Admin",
    "ALERT_ADMIN": "Alert Admin",
    "ELECTORAL_ADMIN": "Electoral Admin",
    "SUPER_ADMIN": "Super admin",
}


TECHNICAL_ONLY = "Only the technical team can create or change a Super admin."


def _generate_temp_password() -> str:
    alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz"
    part1 = "".join(secrets.choice(alphabet) for _ in range(5))
    part2 = "".join(secrets.choice(alphabet) for _ in range(5))
    part3 = "".join(secrets.choice(string.digits) for _ in range(2))
    return f"Bassa-{part1}-{part2}!{part3}"


def _primary_branch_code(user) -> str:
    names = set(user.groups.values_list("name", flat=True))
    if user.is_superuser or SUPER_ADMIN in names:
        return "SUPER_ADMIN"
    for code, group_name in BRANCH_GROUP_MAP.items():
        if code != "SUPER_ADMIN" and group_name in names:
            return code
    return "CREATIVE_ADMIN"


def _is_own_account(user) -> bool:
    """
    The person's own account, with an admin role added. Nobody else may choose
    its password or email: that would let them sign in and vote as that person.
    """
    return (
        hasattr(user, "student_profile")
        or user.admin_invitations.filter(outcome=AdminInvitation.Outcome.ACCEPTED).exists()
    )


def _serialize_admin(user) -> dict:
    try:
        meta = user.admin_meta
    except AdminAccountMeta.DoesNotExist:
        meta = None
    return {
        "id": user.pk,
        "username": user.username,
        "email": user.email,
        "full_name": user.get_full_name() or user.username,
        "branch": _primary_branch_code(user),
        "branch_label": BRANCH_DEFAULT_TITLES.get(_primary_branch_code(user), "Admin"),
        "branch_title": meta.branch_title if meta else "",
        "branches": admin_branches_for(user),
        "is_active": user.is_active,
        "is_superuser": user.is_superuser,
        "must_change_password": bool(meta.must_change_password) if meta else False,
        "own_account": _is_own_account(user),
        "temp_password_issued_at": meta.temp_password_issued_at if meta else None,
        "last_login": user.last_login,
        "date_joined": user.date_joined,
    }


def _send_temp_login_email(
    email: str, full_name: str, branch_label: str, username: str, temp_password: str, is_reset: bool
) -> tuple[bool, str | None]:
    try:
        sent = send(
            "admin_login", email, name=full_name or email, role=branch_label, email=email, password=temp_password,
            is_reset=is_reset,
        )
        if sent < 1:
            return False, "Email backend did not accept recipient."
        return True, None
    except Exception:
        logger.exception("Failed to send admin temporary credential email to %s", email)
        return False, "SMTP delivery failed; verify EMAIL_HOST and credentials in server settings."


def _should_return_temp_password(email_sent: bool) -> bool:
    """
    Never expose plaintext passwords over HTTP once production SMTP succeeded.
    Expose only in local/console mode (or as an emergency fallback if SMTP failed).
    """
    smtp_active = bool(settings.EMAIL_HOST and settings.EMAIL_HOST_PASSWORD) and not settings.DEBUG
    return (not smtp_active) or (not email_sent)


@api_view(["GET", "POST"])
@permission_classes([IsSuperAdmin])
def manage_admins(request):
    User = get_user_model()
    if request.method == "GET":
        admins = (
            admin_accounts()
            .select_related("admin_meta")
            .prefetch_related("groups")
            .order_by("-is_superuser", "first_name", "email")
        )
        return Response({"results": [_serialize_admin(u) for u in admins]})

    SessionAuthentication().enforce_csrf(request)
    email = str(request.data.get("email", "")).strip().lower()
    full_name = str(request.data.get("full_name", "")).strip()
    branch = str(request.data.get("branch", "")).strip().upper()
    branch_title = str(request.data.get("branch_title", "")).strip()

    if not email or not full_name:
        return Response({"detail": "Email and full name are required."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        validate_email(email)
    except DjangoValidationError:
        return Response({"detail": "Enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)
    if branch not in BRANCH_GROUP_MAP:
        return Response({"detail": "Choose a valid admin branch."}, status=status.HTTP_400_BAD_REQUEST)
    if branch != "SUPER_ADMIN":
        return Response({"detail": "Invite them instead, so they use their own account."}, status=status.HTTP_400_BAD_REQUEST)
    if not request.user.is_superuser:
        return Response({"detail": TECHNICAL_ONLY}, status=status.HTTP_403_FORBIDDEN)
    if User.objects.filter(email__iexact=email).exists():
        return Response({"detail": "An account with this email already exists."}, status=status.HTTP_400_BAD_REQUEST)

    parts = full_name.split(None, 1)
    first_name = parts[0]
    last_name = parts[1] if len(parts) > 1 else ""
    base_username = (email.split("@", 1)[0] or "admin").lower().replace("+", "-")[:40]
    username = base_username
    suffix = 1
    while User.objects.filter(username__iexact=username).exists():
        username = f"{base_username}-{suffix}"
        suffix += 1

    temp_password = _generate_temp_password()
    now = timezone.now()

    with transaction.atomic():
        user = User.objects.create_user(
            username=username,
            email=email,
            password=temp_password,
            first_name=first_name,
            last_name=last_name,
        )
        user.groups.add(Group.objects.get_or_create(name=BRANCH_GROUP_MAP[branch])[0])

        AdminAccountMeta.objects.create(
            user=user,
            branch_title=branch_title or BRANCH_DEFAULT_TITLES[branch],
            must_change_password=True,
            created_by=request.user,
            temp_password_issued_at=now,
        )
        record(
            request.user,
            "ADMIN_ACCOUNT_CREATED",
            user,
            after={"email": email, "branch": branch},
        )

    admin_changed("A new admin was created", user, BRANCH_DEFAULT_TITLES[branch], request.user)
    email_sent, email_error = _send_temp_login_email(
        email=email,
        full_name=full_name,
        branch_label=branch_title or BRANCH_DEFAULT_TITLES[branch],
        username=username,
        temp_password=temp_password,
        is_reset=False,
    )

    payload = _serialize_admin(user)
    payload["email_sent"] = email_sent
    if email_error:
        payload["email_error"] = email_error
    if _should_return_temp_password(email_sent):
        payload["temporary_password"] = temp_password
    return Response(payload, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsSuperAdmin])
def manage_admin_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    User = get_user_model()
    # Admins only: resetting a student's password here would let an admin sign in and vote as them.
    target = get_object_or_404(admin_accounts(), pk=pk)
    if target.pk != request.user.pk and not request.user.is_superuser and _primary_branch_code(target) == "SUPER_ADMIN":
        return Response({"detail": TECHNICAL_ONLY}, status=status.HTTP_403_FORBIDDEN)

    if request.method == "DELETE":
        if target.pk == request.user.pk:
            return Response({"detail": "You cannot delete your own account."}, status=400)
        unused = AdminAccountMeta.objects.filter(user=target, must_change_password=True).exists()
        before = {"email": target.email, "branch": _primary_branch_code(target), "unused": unused}
        record(request.user, "ADMIN_ACCOUNT_REVOKED", target, before=before)
        target.is_staff = False
        target.is_superuser = False
        target.groups.remove(*Group.objects.filter(name__in=ADMIN_GROUPS))
        # Only the role goes: the person keeps their own account, posts and sign-in.
        # An account whose temporary password was never changed has no owner yet.
        if not _is_own_account(target) and before["unused"]:
            target.is_active = False
            revoke_user_sessions(target.pk)
        target.save()
        AdminAccountMeta.objects.filter(user=target).delete()
        AdminDevice.objects.filter(user=target).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    before = {
        "branch": _primary_branch_code(target),
        "is_active": target.is_active,
        "email": target.email,
    }
    data = request.data
    temp_password = None
    if _is_own_account(target) and target.pk != request.user.pk and ({"reset_password", "email", "full_name"} & set(data)):
        return Response(
            {"detail": "This is their own account. They can reset their password themselves with Forgot password."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        if "full_name" in data:
            full_name = str(data.get("full_name", "")).strip()
            if full_name:
                parts = full_name.split(None, 1)
                target.first_name = parts[0]
                target.last_name = parts[1] if len(parts) > 1 else ""

        if "email" in data:
            new_email = str(data.get("email", "")).strip().lower()
            if new_email and new_email != target.email:
                try:
                    validate_email(new_email)
                except DjangoValidationError:
                    return Response({"detail": "Enter a valid email address."}, status=400)
                if User.objects.filter(email__iexact=new_email).exclude(pk=target.pk).exists():
                    return Response({"detail": "That email is already used by another account."}, status=400)
                target.email = new_email

        if "is_active" in data:
            next_active = bool(data.get("is_active"))
            if target.pk == request.user.pk and not next_active:
                return Response({"detail": "You cannot suspend your own account."}, status=400)
            target.is_active = next_active

        if "branch" in data:
            branch = str(data.get("branch", "")).strip().upper()
            if branch not in BRANCH_GROUP_MAP:
                return Response({"detail": "Choose a valid admin branch."}, status=400)
            if target.pk == request.user.pk and branch != "SUPER_ADMIN":
                return Response({"detail": "You cannot remove your own Super admin role."}, status=400)
            if branch == "SUPER_ADMIN" and not request.user.is_superuser and target.pk != request.user.pk:
                return Response({"detail": TECHNICAL_ONLY}, status=status.HTTP_403_FORBIDDEN)
            if target.is_superuser and branch != "SUPER_ADMIN":
                return Response({"detail": "Change a technical account in Django admin."}, status=400)
            if not target.is_superuser:
                target.groups.remove(*Group.objects.filter(name__in=ADMIN_GROUPS))
                target.groups.add(Group.objects.get_or_create(name=BRANCH_GROUP_MAP[branch])[0])

        meta, _ = AdminAccountMeta.objects.get_or_create(user=target)
        if "branch_title" in data:
            meta.branch_title = str(data.get("branch_title", "")).strip()[:120]

        if data.get("reset_password"):
            temp_password = _generate_temp_password()
            target.set_password(temp_password)
            target.passkeys.all().delete()
            meta.must_change_password = True
            meta.temp_password_issued_at = timezone.now()

        target.save()
        meta.save()
        if not target.is_active or temp_password:
            revoke_user_sessions(target.pk)

        after = {
            "branch": _primary_branch_code(target),
            "is_active": target.is_active,
            "email": target.email,
            "password_reset": bool(temp_password),
        }
        record(request.user, "ADMIN_ACCOUNT_UPDATED", target, before=before, after=after)

    if after["branch"] != before["branch"]:
        admin_changed("An admin's role was changed", target, BRANCH_DEFAULT_TITLES[after["branch"]], request.user)
    email_sent = False
    email_error = None
    if temp_password and target.email:
        email_sent, email_error = _send_temp_login_email(
            email=target.email,
            full_name=target.get_full_name() or target.username,
            branch_label=meta.branch_title or BRANCH_DEFAULT_TITLES.get(_primary_branch_code(target), "Admin"),
            username=target.username,
            temp_password=temp_password,
            is_reset=True,
        )

    payload = _serialize_admin(target)
    if temp_password:
        payload["email_sent"] = email_sent
        if email_error:
            payload["email_error"] = email_error
        if _should_return_temp_password(email_sent):
            payload["temporary_password"] = temp_password
    return Response(payload)
