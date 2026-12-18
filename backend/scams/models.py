"""
Safety Alert & Scam awareness (blueprint screen S14 + confidential student safety reporting).

Provides:
1. Confidential safety & harassment reporting (physical bullying, cyberbullying,
   threats/intimidation, extortion/cheating, and sexual harassment / lecturer misconduct)
   with anonymous-by-default submission and random tracking IDs.
2. Official fee schedules, payment channels, and red flags so students avoid payment scams.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone


class SafetyCategory(models.TextChoices):
    PHYSICAL_BULLYING = "PHYSICAL_BULLYING", "Physical bullying or assault"
    CYBER_BULLYING = "CYBER_BULLYING", "Cyberbullying or online abuse"
    THREAT_INTIMIDATION = "THREAT_INTIMIDATION", "Threats or intimidation"
    CHEATED_EXTORTION = "CHEATED_EXTORTION", "Cheated, extorted, or scammed"
    LECTURER_MISCONDUCT = "LECTURER_MISCONDUCT", "Sexual harassment or lecturer misconduct"
    OTHER_SAFETY = "OTHER_SAFETY", "Other urgent safety concern"


class SafetyUrgency(models.TextChoices):
    STANDARD = "STANDARD", "Standard review"
    URGENT = "URGENT", "Urgent — ongoing threat"


class AccusedRole(models.TextChoices):
    FELLOW_STUDENT = "FELLOW_STUDENT", "Fellow student(s)"
    LECTURER_STAFF = "LECTURER_STAFF", "Lecturer or staff member"
    GROUP_OR_OUTSIDER = "GROUP_OR_OUTSIDER", "Group, cult, or outsider"
    PREFER_NOT_TO_SAY = "PREFER_NOT_TO_SAY", "Prefer not to say"


class SafetyStatus(models.TextChoices):
    RECEIVED = "RECEIVED", "Received"
    UNDER_REVIEW = "UNDER_REVIEW", "Under review"
    ACTION_TAKEN = "ACTION_TAKEN", "Action taken"
    CLOSED = "CLOSED", "Closed"


class SafetyReport(models.Model):
    """Confidential student safety, bullying, extortion, or misconduct report."""

    tracking_id = models.CharField(max_length=20, unique=True, editable=False)
    category = models.CharField(max_length=30, choices=SafetyCategory.choices)
    urgency = models.CharField(max_length=16, choices=SafetyUrgency.choices, default=SafetyUrgency.STANDARD)
    accused_role = models.CharField(
        max_length=24, choices=AccusedRole.choices, default=AccusedRole.PREFER_NOT_TO_SAY
    )
    location_or_department = models.CharField(
        max_length=160,
        blank=True,
        help_text="Optional department, venue, or online platform where it happened.",
    )
    description = models.TextField(max_length=3000)

    is_anonymous = models.BooleanField(default=True)
    contact_name = models.CharField(max_length=120, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=40, blank=True)
    submitter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )

    status = models.CharField(max_length=20, choices=SafetyStatus.choices, default=SafetyStatus.RECEIVED)
    public_response = models.TextField(
        blank=True, help_text="Shown to the student on the status check. Required before marking Action taken."
    )
    internal_notes = models.TextField(blank=True, help_text="Restricted to Welfare & Ethics moderators only.")
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_safety_reports",
    )

    created_at = models.DateTimeField(default=timezone.now, editable=False)
    updated_at = models.DateTimeField(auto_now=True)
    responded_at = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status", "category", "urgency"])]
        verbose_name = "safety alert report"

    def __str__(self) -> str:
        return f"{self.tracking_id} ({self.get_category_display()})"


class FeeSchedule(models.Model):
    """One set of official fees for a session. Only one is current."""

    session_label = models.CharField(max_length=40, help_text="For example 2026/2027")
    effective_date = models.DateField(help_text="The date these fees take effect.")
    source = models.CharField(
        max_length=200,
        help_text="Where the figures come from, for example 'Bursary circular BUR/2026/14'.",
    )
    verified_by = models.CharField(max_length=200, help_text="Name and office of the person who checked.")
    last_verified = models.DateField()
    is_sample = models.BooleanField(
        default=False,
        help_text="Tick for placeholder figures. The public page then shows a warning.",
    )
    is_current = models.BooleanField(default=False)

    class Meta:
        ordering = ["-effective_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["is_current"],
                condition=models.Q(is_current=True),
                name="one_current_fee_schedule",
            )
        ]

    def __str__(self) -> str:
        return f"Fees {self.session_label} (from {self.effective_date})"


class Fee(models.Model):
    schedule = models.ForeignKey(FeeSchedule, on_delete=models.CASCADE, related_name="fees")
    name = models.CharField(max_length=200)
    applies_to = models.CharField(max_length=200, help_text="For example 'New students' or 'All students'.")
    amount_naira = models.DecimalField(max_digits=12, decimal_places=2)
    notes = models.CharField(max_length=300, blank=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "name"]

    def __str__(self) -> str:
        return f"{self.name}: NGN {self.amount_naira:,.2f}"


class PaymentChannel(models.Model):
    """An official way to pay. Only published channels appear publicly."""

    name = models.CharField(max_length=200)
    description = models.TextField()
    url = models.URLField(blank=True, help_text="Leave blank for in-person channels.")
    display_order = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["display_order", "name"]

    def __str__(self) -> str:
        return self.name


class RedFlag(models.Model):
    """One warning sign on the scam checklist."""

    title = models.CharField(max_length=200)
    explanation = models.TextField()
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "id"]

    def __str__(self) -> str:
        return self.title
