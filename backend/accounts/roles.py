"""
Roles (blueprint section 2.3). A role is a Django group with the same name,
except Super admin, which is Django's superuser flag.

Use require_role() on every API view that changes data. Hiding a button in
the frontend is not security.
"""
from rest_framework.permissions import BasePermission

SUPER_ADMIN = "Super admin"
MODERATOR = "Moderator"
EDITOR = "Editor"
STUDENT = "Student"
ALUMNI = "Alumni"


def roles_for(user) -> list[str]:
    if not user.is_authenticated:
        return []
    roles = sorted(user.groups.values_list("name", flat=True))
    if user.is_superuser:
        roles.insert(0, SUPER_ADMIN)
    return roles


def require_role(*allowed: str) -> type[BasePermission]:
    """DRF permission class: allow the request only if the user has one of the roles."""

    class HasRole(BasePermission):
        message = "You do not have permission to do this."

        def has_permission(self, request, view):
            user = request.user
            if not user or not user.is_authenticated:
                return False
            if user.is_superuser:
                return True
            return user.groups.filter(name__in=allowed).exists()

    HasRole.__name__ = f"HasRole_{'_'.join(a.replace(' ', '') for a in allowed)}"
    return HasRole
