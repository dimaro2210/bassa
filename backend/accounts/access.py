"""
Who may use each address of the API.

Every address is closed unless it says otherwise: the default is SignedIn
(REST_FRAMEWORK in settings), and one open to visitors must be marked Public.
accounts/tests_access.py lists them all and fails when one is not accounted for.
"""
from rest_framework.permissions import AllowAny, IsAuthenticated


class Public(AllowAny):
    """Visitors too. Use only for information that may appear on a notice board."""


class SignedIn(IsAuthenticated):
    """Anyone with an account."""


def can_see_contacts(user) -> bool:
    """
    Personal phone and WhatsApp numbers of leaders, staff and alumni: checked
    BASSA members, alumni and admins. Not guests, nor anyone still waiting.
    """
    if not (user and user.is_authenticated and user.is_active):
        return False
    from .membership import is_member
    from .roles import admin_branches_for

    return is_member(user) or bool(admin_branches_for(user))
