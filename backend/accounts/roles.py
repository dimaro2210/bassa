"""
Roles. There are four admins, each a Django group with the same name:

* Super admin: oversees everything and creates the other three.
* Creative Admin, Alert Admin, Electoral Admin: one area each.

None of them can open Django admin. That is for the technical team only: a
Django superuser, who can also do everything a Super admin can and is the only
one who can create or change a Super admin.

Use the permission classes on every API view. Hiding a button in the frontend
is not security.
"""
from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework.permissions import BasePermission

SUPER_ADMIN = "Super admin"
CREATIVE_ADMIN = "Creative Admin"
ALERT_ADMIN = "Alert Admin"
ELECTORAL_ADMIN = "Electoral Admin"
STUDENT = "Student"
ALUMNI = "Alumni"

# Retired roles. No account holds them (accounts migration 0007), but the
# technical team's Django admin screens still understand them.
MODERATOR = "Moderator"
EDITOR = "Editor"

ADMIN_GROUPS = (SUPER_ADMIN, CREATIVE_ADMIN, ALERT_ADMIN, ELECTORAL_ADMIN)

_BRANCHES = ((CREATIVE_ADMIN, "creative"), (ALERT_ADMIN, "alert"), (ELECTORAL_ADMIN, "electoral"))


def _group_names(user) -> set[str]:
    return set(user.groups.values_list("name", flat=True))


def roles_for(user) -> list[str]:
    if not user.is_authenticated:
        return []
    names = _group_names(user)
    if user.is_superuser:
        names.add(SUPER_ADMIN)
    return sorted(names, key=lambda name: (name != SUPER_ADMIN, name))


def is_super_admin(user) -> bool:
    if not user or not user.is_authenticated or not user.is_active:
        return False
    return user.is_superuser or user.groups.filter(name=SUPER_ADMIN).exists()


def admin_branches_for(user) -> list[str]:
    """The Control Center areas this user can open."""
    if not user or not user.is_authenticated or not user.is_active:
        return []
    names = _group_names(user)
    if user.is_superuser or SUPER_ADMIN in names:
        return ["software", "creative", "alert", "electoral"]
    return [branch for group, branch in _BRANCHES if group in names]


def admin_ready(user) -> bool:
    """False while an admin has a temporary password, or a new device has not given its emailed code."""
    if getattr(user, "admin_code_needed", False):
        return False
    meta = getattr(user, "admin_meta", None)
    return meta is None or not meta.must_change_password


def admin_accounts():
    """Everyone with an admin role, suspended ones included."""
    return get_user_model().objects.filter(
        pk__in=get_user_model().objects.filter(Q(is_superuser=True) | Q(groups__name__in=ADMIN_GROUPS)).values("pk")
    )


def active_admins(*groups: str):
    """Active holders of these roles, plus every Super admin. For notices by email."""
    return get_user_model().objects.filter(
        pk__in=get_user_model()
        .objects.filter(Q(is_superuser=True) | Q(groups__name__in=(SUPER_ADMIN, *groups)), is_active=True)
        .values("pk")
    )


def require_role(*allowed: str) -> type[BasePermission]:
    """DRF permission class: allow the request only if the user has one of the roles."""

    class HasRole(BasePermission):
        message = "You do not have permission to do this."

        def has_permission(self, request, view):
            user = request.user
            if not user or not user.is_authenticated:
                return False
            return is_super_admin(user) or user.groups.filter(name__in=allowed).exists()

    HasRole.__name__ = f"HasRole_{'_'.join(a.replace(' ', '') for a in allowed)}"
    return HasRole
