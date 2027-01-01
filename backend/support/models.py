"""Reports about accounts, and messages asking for help."""
from django.conf import settings
from django.db import models


class AccountReport(models.Model):
    """One person says something is wrong with another's account. The reported person never learns who."""

    class Reason(models.TextChoices):
        FAKE = "FAKE", "Pretending to be someone else"
        SCAM = "SCAM", "Scam or fraud"
        ABUSE = "ABUSE", "Insults, threats or bullying"
        SEXUAL = "SEXUAL", "Sexual content"
        SPAM = "SPAM", "Spam"
        OTHER = "OTHER", "Something else"

    class Status(models.TextChoices):
        OPEN = "OPEN", "Waiting"
        SUSPENDED = "SUSPENDED", "Account suspended"
        WARNED = "WARNED", "Person warned"
        DISMISSED = "DISMISSED", "Nothing wrong found"

    person = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reports_about")
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    # The post it was reported from, if any.
    post = models.ForeignKey(
        "publications.PublicPublication", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    reason = models.CharField(max_length=10, choices=Reason.choices)
    details = models.TextField(max_length=1000, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN, db_index=True)
    note = models.CharField(max_length=300, blank=True)
    handled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    handled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["person", "reporter"], condition=models.Q(status="OPEN"), name="one_open_report_each"
            )
        ]

    def __str__(self) -> str:
        return f"Report {self.pk} ({self.get_status_display()})"


class HelpMessage(models.Model):
    """A question to the people who run BASSA. Visitors may ask too, for example when they cannot sign in."""

    class Topic(models.TextChoices):
        ACCOUNT = "ACCOUNT", "Signing in or my account"
        MEMBERSHIP = "MEMBERSHIP", "My BASSA membership"
        POSTS = "POSTS", "Posts, comments or profiles"
        PROBLEM = "PROBLEM", "Something is not working"
        OTHER = "OTHER", "Something else"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="help_messages"
    )
    name = models.CharField(max_length=120)
    email = models.EmailField()
    topic = models.CharField(max_length=12, choices=Topic.choices)
    message = models.TextField(max_length=2000)
    reply = models.TextField(max_length=2000, blank=True)
    replied_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    replied_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self) -> str:
        return f"Help {self.pk}"
