from django.conf import settings
from django.db import models


class StudentProfile(models.Model):
    """Links a Django user account to a BASSA student's matric number and department."""

    LEVEL_CHOICES = [
        ("100L", "100 Level"),
        ("200L", "200 Level"),
        ("300L", "300 Level"),
        ("400L", "400 Level"),
        ("500L", "500 Level"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="student_profile",
    )
    matric_number = models.CharField(
        max_length=40,
        unique=True,
        help_text="Official University of Africa matriculation number (e.g. UAT/CSC/2023/001).",
    )
    department = models.ForeignKey(
        "faculty.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="students",
    )
    level = models.CharField(max_length=10, choices=LEVEL_CHOICES, default="100L")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["matric_number"]

    def save(self, *args, **kwargs):
        self.matric_number = self.matric_number.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.matric_number} ({self.user.get_full_name() or self.user.email})"
