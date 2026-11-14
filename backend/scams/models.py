"""
Scam awareness (blueprint screen S14).

Students use this page to check what they should pay and where. Wrong
figures here would help scammers, so every fee schedule records who
verified it and when, and a schedule marked as sample shows a warning on
the public page until a real, verified schedule replaces it.
"""
from django.db import models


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
