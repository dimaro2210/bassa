"""
Session login for the React frontend (blueprint A1).

* GET  /api/auth/me/      who is signed in; also sets the CSRF cookie
* POST /api/auth/login/   email and password; 5 attempts per minute per IP
* POST /api/auth/logout/

Errors never say whether the email exists.
"""
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from .roles import roles_for

GENERIC_ERROR = "Email or password is incorrect."


class LoginRateThrottle(SimpleRateThrottle):
    """Counts every login attempt per IP address, signed in or not."""

    scope = "login"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


def me_payload(user) -> dict:
    if not user.is_authenticated:
        return {"authenticated": False}
    return {
        "authenticated": True,
        "name": user.get_full_name() or user.get_username(),
        "email": user.email,
        "roles": roles_for(user),
        "can_open_admin": user.is_staff,
    }


@ensure_csrf_cookie
@api_view(["GET"])
def me(request):
    return Response(me_payload(request.user))


@api_view(["POST"])
@throttle_classes([LoginRateThrottle])
def login_view(request):
    # DRF skips CSRF for anonymous users, but a login form must be protected
    # against login CSRF, so check it explicitly.
    SessionAuthentication().enforce_csrf(request)

    email = str(request.data.get("email", "")).strip()
    password = str(request.data.get("password", ""))
    if not email or not password:
        return Response({"detail": "Enter your email and password."}, status=status.HTTP_400_BAD_REQUEST)

    User = get_user_model()
    account = User.objects.filter(email__iexact=email, is_active=True).first()
    if account is None:
        # Hash anyway so a missing account takes as long as a wrong password.
        User().set_password(password)
        return Response({"detail": GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)

    user = authenticate(request, username=account.get_username(), password=password)
    if user is None:
        return Response({"detail": GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)

    login(request, user)
    return Response(me_payload(user))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    logout(request)
    return Response(status=status.HTTP_204_NO_CONTENT)
