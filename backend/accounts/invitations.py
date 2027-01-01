"""
Being invited to an admin role, seen from the invited person's side.

The role is added to the account they already have. A code sent to their email
proves it is them, so no password is ever made up or sent.
"""
from django.contrib.auth.models import Group
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from audit.models import record
from mailer.alerts import admin_changed

from .access import SignedIn
from .admin_codes import PURPOSE, code_given, trust_this_device
from .models import AdminAccountMeta, AdminInvitation, StudentProfile
from .notices import tell
from .roles import ADMIN_GROUPS, admin_branches_for
from .sessions import revoke_user_sessions

NOT_SENT = "We could not send the code to your email. Try again in a few minutes."
TOO_MANY = "You have asked for too many codes. Wait an hour and try again."


def _email_is_theirs(user) -> bool:
    """Anyone can type somebody else's address at sign-up, so an unconfirmed one proves nothing."""
    student = StudentProfile.objects.filter(user=user).first()
    return bool(user.email) and (student is None or student.email_verified)


def open_invitations(user):
    if not user or not user.is_authenticated:
        return AdminInvitation.objects.none()
    mine = Q(user=user)
    if _email_is_theirs(user):
        mine |= Q(user=None, email__iexact=user.email)
    return AdminInvitation.objects.waiting().filter(mine)


def describe(invitation) -> dict:
    return {
        "id": invitation.pk,
        "role": invitation.get_role_display(),
        "does": invitation.does,
        "invited_by": (invitation.invited_by.get_full_name() if invitation.invited_by else "") or "The Super admin",
        "expires_at": invitation.expires_at,
        "created_at": invitation.created_at,
        "is_read": invitation.is_read,
    }


@api_view(["GET"])
@permission_classes([SignedIn])
def my_invitations(request):
    return Response({"results": [describe(i) for i in open_invitations(request.user).select_related("invited_by")]})


def _send_code(user) -> Response:
    from .views import _issue_otp_email, _otp_limit_reached

    if _otp_limit_reached(user, PURPOSE):
        return Response({"detail": TOO_MANY}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    if not _issue_otp_email(user, PURPOSE):
        return Response({"detail": NOT_SENT}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    return Response({"detail": f"We sent a 6-digit code to {user.email}."})


@api_view(["POST"])
@permission_classes([SignedIn])
def answer_invitation(request, pk: int):
    """{"accept": true} emails a code; {"accept": false} turns the invitation down."""
    invitation = get_object_or_404(open_invitations(request.user), pk=pk)
    if request.data.get("accept") is True:
        return _send_code(request.user)
    if request.data.get("accept") is False:
        invitation.close(AdminInvitation.Outcome.DECLINED, user=request.user)
        record(request.user, "ADMIN_INVITE_DECLINED", invitation, after={"role": invitation.role})
        return Response({"detail": "You turned this invitation down."})
    return Response({"detail": "Send accept as true or false."}, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
@permission_classes([SignedIn])
def confirm_invitation(request, pk: int):
    """The right code adds the role to this account."""
    from .views import _verify_otp, me_payload

    user = request.user
    get_object_or_404(open_invitations(user), pk=pk)
    ok, problem = _verify_otp(user, PURPOSE, str(request.data.get("code", "")))
    if not ok:
        return Response({"detail": problem}, status=status.HTTP_400_BAD_REQUEST)
    with transaction.atomic():
        # Again, held still: it may have been cancelled while the code was typed.
        invitation = get_object_or_404(open_invitations(user).select_for_update(of=("self",)), pk=pk)
        if admin_branches_for(user):
            return Response({"detail": "You are already an admin."}, status=status.HTTP_409_CONFLICT)
        user.groups.remove(*Group.objects.filter(name__in=ADMIN_GROUPS))
        user.groups.add(Group.objects.get_or_create(name=invitation.get_role_display())[0])
        AdminAccountMeta.objects.update_or_create(
            user=user,
            defaults={
                "branch_title": invitation.get_role_display(),
                "must_change_password": False,
                "created_by": invitation.invited_by,
            },
        )
        # The code went to this address, so it is certainly theirs.
        StudentProfile.objects.filter(user=user).update(email_verified=True)
        invitation.close(AdminInvitation.Outcome.ACCEPTED, user=user)
        record(user, "ADMIN_INVITE_ACCEPTED", user, after={"role": invitation.role})
    # Devices signed in before now have not given a code.
    revoke_user_sessions(user.pk, keep=request.session.session_key)
    code_given(request, user)
    if invitation.invited_by:
        tell(
            invitation.invited_by, "INVITE_ACCEPTED",
            f"{user.get_full_name()} accepted and is now {invitation.get_role_display()}", "/super/admins", in_admin=True,
        )
    admin_changed("A new admin joined", user, invitation.get_role_display(), invitation.invited_by or user)
    response = Response(me_payload(user, request))
    trust_this_device(request, response, user)
    return response


@api_view(["POST"])
@permission_classes([SignedIn])
def admin_code(request):
    """A new device on the admin page: without a code this emails one, with it the page opens."""
    from .views import _verify_otp, me_payload

    user = request.user
    if not getattr(user, "admin_code_needed", False):
        return Response(me_payload(user, request))
    if "code" not in request.data:
        return _send_code(user)
    ok, problem = _verify_otp(user, PURPOSE, str(request.data["code"]))
    if not ok:
        return Response({"detail": problem}, status=status.HTTP_400_BAD_REQUEST)
    code_given(request, user)
    response = Response(me_payload(user, request))
    trust_this_device(request, response, user)
    return response
