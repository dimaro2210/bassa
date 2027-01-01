"""
Faculty information hub (blueprint Sprint 2: screens S1 and S3 to S8).

Content is edited by staff in the Django admin (/django-admin/) and read by the
React frontend through the read-only API in views.py.
"""
from django.core.exceptions import ValidationError
from django.db import models
from django.utils.text import slugify


class FacultyProfile(models.Model):
    """Single row holding the About page (S3). Edit it in the admin."""

    name = models.CharField(max_length=200, default="Faculty of Basic and Applied Sciences")
    association_name = models.CharField(
        max_length=200, default="Basic and Applied Sciences Student Association"
    )
    tagline = models.CharField(max_length=200, default="Knowledge, Research & Service")
    overview = models.TextField()
    vision = models.TextField()
    mission = models.TextField()
    dean_name = models.CharField(max_length=200)
    dean_message = models.TextField()
    dean_photo = models.ImageField(upload_to="dean/", blank=True)
    dean_photo_consent = models.BooleanField(
        default=False, help_text="Only show the photo when signed consent is on file."
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "faculty profile"
        verbose_name_plural = "faculty profile"

    def __str__(self) -> str:
        return self.name


class SiteContact(models.Model):
    """Single row holding the official contact links shown across the site."""

    email = models.EmailField(blank=True)
    whatsapp_group_url = models.URLField(blank=True)
    whatsapp_channel_url = models.URLField(blank=True)
    tiktok_url = models.URLField(blank=True)
    voting_live = models.BooleanField(default=False, help_text="Off: the voting page says Coming soon.")

    def __str__(self) -> str:
        return "Site contact links"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class HistoryEvent(models.Model):
    """One entry on the About page history timeline."""

    year = models.PositiveIntegerField()
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["year", "id"]

    def __str__(self) -> str:
        return f"{self.year}: {self.title}"


class Department(models.Model):
    name = models.CharField(max_length=200, unique=True)
    slug = models.SlugField(max_length=200, unique=True, blank=True)
    short_description = models.CharField(max_length=300)
    overview = models.TextField()
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=40, blank=True)
    office_location = models.CharField(max_length=200, blank=True)
    matric_code = models.CharField(
        max_length=2, blank=True, help_text="The two numbers for this department in a matric number, for example 04."
    )
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "name"]
        constraints = [
            models.UniqueConstraint(fields=["matric_code"], condition=~models.Q(matric_code=""), name="one_department_per_matric_code")
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name

    @property
    def hod(self):
        """The current Head of Department, if one is published."""
        return (
            self.staff.filter(is_hod=True, is_published=True, tenure_end__isnull=True)
            .order_by("-tenure_start")
            .first()
        )


class Programme(models.Model):
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name="programmes")
    name = models.CharField(max_length=200)
    award = models.CharField(max_length=40, help_text="For example B.Sc.")
    duration_years = models.PositiveSmallIntegerField(default=4)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.award} {self.name}"


class StaffMember(models.Model):
    """Academic or administrative staff (S7, S8)."""

    title = models.CharField(max_length=40, blank=True, help_text="Prof., Dr., Mr., Mrs.")
    full_name = models.CharField(max_length=200)
    position = models.CharField(max_length=200, help_text="Office held, e.g. Senior Lecturer")
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name="staff"
    )
    is_hod = models.BooleanField("Head of Department", default=False)
    official_email = models.EmailField(blank=True)
    official_phone = models.CharField(max_length=40, blank=True)
    photo = models.ImageField(upload_to="staff/", blank=True)
    photo_consent = models.BooleanField(
        default=False, help_text="The photo is only shown publicly when this is ticked."
    )
    tenure_start = models.DateField(null=True, blank=True)
    tenure_end = models.DateField(null=True, blank=True)
    bio = models.TextField(blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["department__display_order", "-is_hod", "full_name"]
        verbose_name = "staff member"

    def __str__(self) -> str:
        return self.display_name

    @property
    def display_name(self) -> str:
        return f"{self.title} {self.full_name}".strip()


class Announcement(models.Model):
    title = models.CharField(max_length=200)
    body = models.TextField()
    published_at = models.DateTimeField()
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["-published_at"]

    def __str__(self) -> str:
        return self.title


class ConstitutionVersion(models.Model):
    """A version of the association constitution (S6). Only one is current."""

    title = models.CharField(max_length=200, default="BASSA Constitution")
    version_label = models.CharField(max_length=40, help_text="For example 2026 amended edition")
    version_date = models.DateField()
    file = models.FileField(upload_to="constitution/", blank=True)
    table_of_contents = models.JSONField(
        default=list, blank=True, help_text='List of {"title": ..., "page": ...}'
    )
    is_current = models.BooleanField(default=False)

    class Meta:
        ordering = ["-version_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["is_current"],
                condition=models.Q(is_current=True),
                name="one_current_constitution",
            )
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.version_label})"


class Semester(models.Model):
    """Its dates decide what the end-of-semester email report covers."""

    name = models.CharField(max_length=80, help_text="For example First Semester 2026/2027")
    start_date = models.DateField()
    end_date = models.DateField()

    class Meta:
        ordering = ["-start_date"]

    def clean(self):
        super().clean()
        if self.start_date and self.end_date and self.end_date <= self.start_date:
            raise ValidationError({"end_date": "The semester must end after it starts."})

    def __str__(self) -> str:
        return self.name
