"""
Portal guides (blueprint screens S12, S13 and admin D3 to D5).

Step-by-step help for the university portal. Portal screens change, so
every guide has an owner and a "last verified" date. A guide shows a
"Needs re-check" badge after 90 days and drops out of search after 180 days
until someone verifies it again (blueprint 6.5).
"""
from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.text import slugify

from content.workflow import ContentStatus  # noqa: F401  (re-exported for older imports)

STALE_AFTER_DAYS = 90
HIDDEN_FROM_SEARCH_AFTER_DAYS = 180
VERIFIED_WITHIN_DAYS_TO_PUBLISH = 30


class GuideCategory(models.TextChoices):
    REGISTRATION = "REGISTRATION", "Registration"
    FEES = "FEES", "Fees and payments"
    RESULTS = "RESULTS", "Results"
    HOSTEL = "HOSTEL", "Hostel"
    ACCOUNT = "ACCOUNT", "Portal account"


class Guide(models.Model):
    title = models.CharField(max_length=160)
    slug = models.SlugField(max_length=160, unique=True, blank=True)
    summary = models.CharField(max_length=300, help_text="One or two sentences shown on the guide card.")
    category = models.CharField(max_length=20, choices=GuideCategory.choices)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="owned_guides",
        help_text="The person responsible for keeping this guide correct.",
    )
    status = models.CharField(max_length=20, choices=ContentStatus.choices, default=ContentStatus.DRAFT)
    is_sample = models.BooleanField(
        default=False, help_text="Tick for placeholder guides. The public page then shows a warning."
    )
    last_verified_at = models.DateTimeField(null=True, blank=True, editable=False)
    stale_notified_at = models.DateTimeField(null=True, blank=True, editable=False)
    published_at = models.DateTimeField(null=True, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["title"]
        indexes = [models.Index(fields=["status", "last_verified_at"])]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.title)[:160]
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.title

    @property
    def age_days(self) -> int | None:
        if self.last_verified_at is None:
            return None
        return (timezone.now() - self.last_verified_at).days

    @property
    def is_stale(self) -> bool:
        return self.age_days is None or self.age_days > STALE_AFTER_DAYS

    @property
    def is_hidden_from_search(self) -> bool:
        return self.age_days is None or self.age_days > HIDDEN_FROM_SEARCH_AFTER_DAYS

    @staticmethod
    def searchable_cutoff():
        return timezone.now() - timedelta(days=HIDDEN_FROM_SEARCH_AFTER_DAYS)


class GuideStep(models.Model):
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name="steps")
    order = models.PositiveIntegerField(default=0)
    title = models.CharField(max_length=160)
    body = models.TextField()
    screenshot = models.ImageField(upload_to="guides/", blank=True, help_text="Compress it first: under 200 KB.")
    screenshot_alt = models.CharField(
        max_length=250, blank=True, help_text="Describe the screenshot for people who cannot see it. Required with a screenshot."
    )

    class Meta:
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return f"{self.guide}: step {self.order}"


class GuideVerification(models.Model):
    """One "I checked this against the live portal" record (D5)."""

    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name="verifications")
    verified_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    verified_at = models.DateTimeField(default=timezone.now)
    note = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-verified_at"]


class HelpfulVote(models.Model):
    """'Was this helpful?' One per browser session per guide. Stores no identity."""

    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name="votes")
    helpful = models.BooleanField()
    created_at = models.DateTimeField(auto_now_add=True)
