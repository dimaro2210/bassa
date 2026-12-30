"""
Student Voice (blueprint screens S15 to S17 and admin D6, D7).

Students send an idea, suggestion, complaint or other message, get a random
tracking ID, and check the status later with that ID. Anonymous submissions
store no submitter and no contact details, and are found only by tracking ID.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone

from config.storage import get_private_media_storage


class Category(models.TextChoices):
    IDEA = "IDEA", "Idea"
    SUGGESTION = "SUGGESTION", "Suggestion"
    COMPLAINT = "COMPLAINT", "Complaint"
    OTHER = "OTHER", "Other"


class Status(models.TextChoices):
    RECEIVED = "RECEIVED", "Received"
    UNDER_REVIEW = "UNDER_REVIEW", "Under review"
    RESPONDED = "RESPONDED", "Responded"
    CLOSED = "CLOSED", "Closed"


OPEN_STATUSES = (Status.RECEIVED, Status.UNDER_REVIEW)


class FeedbackSubmission(models.Model):
    tracking_id = models.CharField(max_length=20, unique=True, editable=False)
    category = models.CharField(max_length=20, choices=Category.choices)
    message = models.TextField(max_length=2000)
    reference = models.CharField(
        max_length=40, blank=True, help_text="Where the student came from, for example 'scam' or 'constitution'."
    )

    is_anonymous = models.BooleanField(default=True)
    contact_name = models.CharField(max_length=120, blank=True)
    contact_email = models.EmailField(blank=True)
    submitter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    image = models.ImageField(upload_to="feedback/", storage=get_private_media_storage, blank=True)
    share_to_blog = models.BooleanField(default=False)
    blog_post = models.OneToOneField(
        "blog.BlogPost",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="voice_submission",
    )

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.RECEIVED)
    public_response = models.TextField(
        blank=True, help_text="Shown to the student on the status page. Required before marking Responded."
    )
    internal_notes = models.TextField(blank=True, help_text="Only moderators see this.")
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_feedback",
        help_text="The moderator handling this submission.",
    )

    created_at = models.DateTimeField(default=timezone.now, editable=False)
    updated_at = models.DateTimeField(auto_now=True)
    response_due_by = models.DateTimeField(editable=False)
    responded_at = models.DateTimeField(null=True, blank=True, editable=False)
    overdue_notified_at = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status", "category"])]
        verbose_name = "feedback submission"

    def __str__(self) -> str:
        return f"{self.tracking_id} ({self.get_category_display()})"

    @property
    def is_overdue(self) -> bool:
        return self.status in OPEN_STATUSES and timezone.now() > self.response_due_by
