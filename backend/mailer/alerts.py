"""Security alerts for the Super admins, sent the moment something happens."""
import hashlib
import secrets

from django.core.cache import cache
from django.utils import timezone

from accounts.roles import active_admins, admin_branches_for

from .models import AdminDevice
from .service import notify

DEVICE_COOKIE = "bassa_device"
DEVICE_COOKIE_AGE = 60 * 60 * 24 * 400
# Somebody attacking the site must not be able to use up the day's emails.
MAX_ALERTS_AN_HOUR = 10
MANY_DELETIONS = 10
DELETION_WINDOW = 10 * 60


def _count(key: str, seconds: int) -> int:
    cache.add(key, 0, seconds)
    try:
        return cache.incr(key)
    except ValueError:  # expired between the two calls
        cache.set(key, 1, seconds)
        return 1


def security_alert(title: str, message: str, facts: list[tuple[str, str]], advice: str) -> None:
    if _count("security-alerts-sent", 3600) > MAX_ALERTS_AN_HOUR:
        return
    when = timezone.localtime().strftime("%d %B %Y, %H:%M")
    notify(
        "security_alert",
        *active_admins().exclude(email="").values_list("email", flat=True),
        title=title, message=message, facts=[*facts, ("When", when)], advice=advice,
    )


def too_many_failed_logins(account) -> None:
    who = "an admin account" if admin_branches_for(account) else "a student account"
    security_alert(
        "Many failed logins",
        f"Someone tried the wrong password too many times on {who}.",
        [("Account", account.email or account.get_full_name())],
        "The account is locked for 15 minutes. Ask its owner if it was them. If not, they should reset their password.",
    )


def admin_changed(title: str, target, role: str, actor) -> None:
    security_alert(
        title,
        "If you or another Super admin did this, there is nothing to do.",
        [("Account", target.email), ("Role", role), ("Done by", actor.get_full_name() or actor.email)],
        "If nobody on your team did this, suspend the account in the admin panel now.",
    )


def many_posts_deleted(actor) -> None:
    """Called for each deletion of somebody else's post. Alerts once when they pile up."""
    if _count(f"deletions:{actor.pk}", DELETION_WINDOW) == MANY_DELETIONS:
        security_alert(
            "Many posts deleted quickly",
            f"One admin deleted {MANY_DELETIONS} posts by other people within 10 minutes.",
            [("Admin", actor.get_full_name() or actor.email)],
            "Ask them if it was on purpose. If not, suspend the account and give it a new password.",
        )


def remember_admin_device(request, response, user) -> None:
    """Alert when an admin signs in from a browser we have not seen. The first one is expected."""
    if not admin_branches_for(user):
        return
    token = request.COOKIES.get(DEVICE_COOKIE) or secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    has_others = AdminDevice.objects.filter(user=user).exists()
    _, is_new = AdminDevice.objects.get_or_create(user=user, token_hash=token_hash)
    response.set_cookie(
        DEVICE_COOKIE, token, max_age=DEVICE_COOKIE_AGE, httponly=True, samesite="Lax", secure=request.is_secure()
    )
    if is_new and has_others:
        security_alert(
            "An admin signed in on a new device",
            "This browser has not been used for this admin account before.",
            [("Admin", user.email), ("Browser", request.META.get("HTTP_USER_AGENT", "Unknown")[:120])],
            "If it was not them, suspend the account and give it a new password.",
        )
