"""Role-based access control helpers for the frontend Control Center."""
from rest_framework.permissions import BasePermission

from accounts.roles import admin_branches_for, admin_ready, is_super_admin


def require_branch(*allowed_branches: str) -> type[BasePermission]:
    """Allow access if the user holds any of the allowed admin branches."""

    class HasBranch(BasePermission):
        message = "Your admin branch does not have permission for this section."

        def has_permission(self, request, view):
            user = request.user
            if not user or not user.is_authenticated or not user.is_active:
                return False
            user_branches = set(admin_branches_for(user))
            return bool(user_branches.intersection(allowed_branches)) and admin_ready(user)

    HasBranch.__name__ = f"HasBranch_{'_'.join(allowed_branches)}"
    return HasBranch


class IsAnyControlAdmin(BasePermission):
    message = "Admin branch access is required."

    def has_permission(self, request, view):
        return bool(admin_branches_for(request.user)) and admin_ready(request.user)


class IsSuperAdmin(BasePermission):
    message = "Super admin permission is required."

    def has_permission(self, request, view):
        return is_super_admin(request.user) and admin_ready(request.user)
