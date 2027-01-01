"""Shared help for tests."""
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient


def member_client() -> APIClient:
    """A browser signed in as an ordinary BASSA member."""
    user, _ = get_user_model().objects.get_or_create(
        username="test-member", defaults={"first_name": "Test", "last_name": "Member"}
    )
    client = APIClient()
    client.force_login(user)
    return client
