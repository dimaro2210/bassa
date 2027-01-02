"""In-app notifications with a history: who did what, when, and where to go."""
from django.contrib.auth import get_user_model
from django.db.models import Q

from .models import Notice
from .roles import ELECTORAL_ADMIN, SUPER_ADMIN

SHOWN = 20


def tell(user, kind: str, text: str, link: str, in_admin: bool = False) -> None:
    """`link` is a page of the main site, or of the admin panel when in_admin."""
    Notice.objects.create(user=user, kind=kind, text=text[:500], link=link, in_admin=in_admin)


def _admins(*groups: str):
    return get_user_model().objects.filter(
        pk__in=get_user_model().objects.filter(Q(is_superuser=True) | Q(groups__name__in=groups), is_active=True).values("pk")
    )


def tell_reviewers(kind: str, text: str, link: str) -> None:
    """Those who check memberships: Super admins and Electoral admins."""
    for admin in _admins(SUPER_ADMIN, ELECTORAL_ADMIN):
        tell(admin, kind, text, link, in_admin=True)


def tell_super_admins(kind: str, text: str, link: str) -> None:
    for admin in _admins(SUPER_ADMIN):
        tell(admin, kind, text, link, in_admin=True)


def describe(notice: Notice) -> dict:
    return {
        "id": notice.pk,
        "kind": notice.kind,
        "text": notice.text,
        "link": notice.link,
        "in_admin": notice.in_admin,
        "is_read": notice.is_read,
        "created_at": notice.created_at,
    }
