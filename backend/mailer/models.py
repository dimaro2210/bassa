from django.conf import settings
from django.db import models


class SentOnce(models.Model):
    """Marks a scheduled email as done, so running the daily job twice sends it once."""

    key = models.CharField(max_length=80, unique=True)
    sent_at = models.DateTimeField(auto_now_add=True)


class AdminDevice(models.Model):
    """A browser an admin has signed in from. Only a hash of its random cookie is kept."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="admin_devices")
    token_hash = models.CharField(max_length=64)
    first_seen = models.DateTimeField(auto_now_add=True)
    # When this browser gave the emailed code. See accounts/admin_codes.py.
    confirmed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "token_hash"], name="one_row_per_admin_device")]
