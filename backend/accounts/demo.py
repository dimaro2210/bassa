"""
The old demo accounts. Their passwords are in the public code history, so they
must not exist on any site.
"""
from django.contrib.auth import get_user_model
from django.db.models import Q

from .roles import SUPER_ADMIN

DEMO_USERNAMES = (
    "demo-student", "demo-alumni", "demo-editor", "demo-moderator",
    "demo-creative", "demo-alert", "demo-electoral", "demo-admin",
)


def demo_accounts():
    return get_user_model().objects.filter(username__in=DEMO_USERNAMES)


def real_super_admin_exists() -> bool:
    return (
        get_user_model()
        .objects.filter(Q(is_superuser=True) | Q(groups__name=SUPER_ADMIN), is_active=True)
        .exclude(username__in=DEMO_USERNAMES)
        .exists()
    )
