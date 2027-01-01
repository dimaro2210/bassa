"""
The emailed code that guards the admin page.

An admin who accepted an invitation has shown that codes reach their email, so
each new device must give one before any admin work. Until then the account
works as an ordinary one. Admins made in other ways have never received a code
and are not asked, so a site whose email is broken cannot lock everyone out.
"""
import hashlib
import secrets

from django.utils import timezone
from django.utils.deprecation import MiddlewareMixin
from django.utils.functional import SimpleLazyObject

from mailer.alerts import DEVICE_COOKIE, DEVICE_COOKIE_AGE
from mailer.models import AdminDevice

from .roles import admin_branches_for

SESSION_FLAG = "admin_code_needed"
PURPOSE = "ADMIN_ACCESS"


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def ask_for_code_if_new_device(request, user) -> None:
    """At sign-in: mark this session when the admin page needs a code first."""
    trusted = AdminDevice.objects.filter(user=user, confirmed_at__isnull=False)
    token = request.COOKIES.get(DEVICE_COOKIE, "")
    needed = (
        bool(admin_branches_for(user)) and trusted.exists() and not trusted.filter(token_hash=_hash(token)).exists()
    )
    request.session[SESSION_FLAG] = needed
    user.admin_code_needed = needed


def trust_this_device(request, response, user) -> None:
    """After a right code: this browser is not asked again."""
    token = request.COOKIES.get(DEVICE_COOKIE) or secrets.token_urlsafe(32)
    AdminDevice.objects.update_or_create(
        user=user, token_hash=_hash(token), defaults={"confirmed_at": timezone.now()}
    )
    response.set_cookie(
        DEVICE_COOKIE, token, max_age=DEVICE_COOKIE_AGE, httponly=True, samesite="Lax", secure=request.is_secure()
    )


def code_given(request, user) -> None:
    request.session[SESSION_FLAG] = False
    user.admin_code_needed = False


class AdminCodeMiddleware(MiddlewareMixin):
    """Puts the session's mark on request.user, where roles.admin_ready() looks for it."""

    def process_request(self, request):
        inner = request.user

        def load():
            signed_in = inner.is_authenticated  # asking loads the real user
            user = getattr(inner, "_wrapped", inner)
            if signed_in:
                user.admin_code_needed = bool(request.session.get(SESSION_FLAG))
            return user

        request.user = SimpleLazyObject(load)
