"""Shared help for tests."""
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from .models import Membership


def member_client() -> APIClient:
    """A browser signed in as an ordinary, verified BASSA member."""
    user, _ = get_user_model().objects.get_or_create(
        username="test-member", defaults={"first_name": "Test", "last_name": "Member"}
    )
    Membership.objects.update_or_create(user=user, defaults={"status": Membership.Status.VERIFIED})
    client = APIClient()
    client.force_login(user)
    return client
