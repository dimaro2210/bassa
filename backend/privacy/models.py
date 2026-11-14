"""
Data removal requests (blueprint S21 "Request removal creates a ticket",
NDPA 2023 consent and removal on request).

Anyone can ask BASSA to remove or correct personal data shown on the site,
for example a photo on a leader profile. Only super admins see the requests.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone


class Relationship(models.TextChoices):
    STUDENT = "STUDENT", "Current student"
    ALUMNI = "ALUMNI", "Former student"
    STAFF = "STAFF", "Staff member"
    OTHER = "OTHER", "Someone else"


class RequestStatus(models.TextChoices):
    RECEIVED = "RECEIVED", "Received"
    IN_PROGRESS = "IN_PROGRESS", "In progress"
    DONE = "DONE", "Done"
    DECLINED = "DECLINED", "Declined"


class RemovalRequest(models.Model):
    reference = models.CharField(max_length=20, unique=True, editable=False)
    full_name = models.CharField(max_length=120)
    email = models.EmailField(help_text="Used only to reply about this request.")
    relationship = models.CharField(max_length=20, choices=Relationship.choices)
    details = models.TextField(max_length=2000, help_text="What should be removed or corrected, and where it appears.")

    status = models.CharField(max_length=20, choices=RequestStatus.choices, default=RequestStatus.RECEIVED)
    resolution_note = models.TextField(blank=True, help_text="What was done. Tell the person by email.")
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    completed_at = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.reference} ({self.get_status_display()})"
