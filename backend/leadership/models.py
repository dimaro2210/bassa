"""
Student leadership (blueprint screens S9 to S11 and admin D8).

Office -> Tenure -> Leader. A tenure with no end date is the current one.
The database allows at most one open tenure per office (partial unique
index), and tenures are only created or closed through
leadership.services.change_tenure / end_current_tenure, which also write
the audit log. Never edit tenure dates directly in the database: past
office holders must stay on record forever (blueprint goal: "no data lost
at handover").
"""
from django.db import models
from django.db.models import F, Q
from django.utils.text import slugify


class Office(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True, help_text="What this office is responsible for.")
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(
        default=True, help_text="Untick if the constitution removes this office. History stays."
    )

    class Meta:
        ordering = ["display_order", "name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name


class Leader(models.Model):
    """A student who has held at least one office. Kept after they graduate."""

    full_name = models.CharField(max_length=200)
    department = models.ForeignKey(
        "faculty.Department", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    level = models.CharField(max_length=20, blank=True, help_text="Academic level, for example 400L")
    photo = models.ImageField(upload_to="leaders/", blank=True)
    photo_consent = models.BooleanField(
        default=False, help_text="The photo is only shown publicly when this is ticked."
    )
    phone = models.CharField(
        max_length=30, blank=True, help_text="Official call number, for example +2348012345678"
    )
    whatsapp = models.CharField(
        max_length=30,
        blank=True,
        help_text="WhatsApp number in international format, for example 2348012345678",
    )
    bio = models.TextField(blank=True)

    class Meta:
        ordering = ["full_name"]

    def __str__(self) -> str:
        return self.full_name


class Tenure(models.Model):
    office = models.ForeignKey(Office, on_delete=models.PROTECT, related_name="tenures")
    leader = models.ForeignKey(Leader, on_delete=models.PROTECT, related_name="tenures")
    session_label = models.CharField(max_length=40, help_text="For example 2026/2027")
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True, help_text="Empty while the tenure is current.")
    philosophy = models.TextField(blank=True, help_text="The leader's statement or priorities for this tenure.")

    class Meta:
        ordering = ["-start_date"]
        indexes = [models.Index(fields=["office", "end_date"])]
        constraints = [
            # Blueprint 6.1 invariant: at most one open tenure per office.
            models.UniqueConstraint(
                fields=["office"],
                condition=Q(end_date__isnull=True),
                name="one_open_tenure_per_office",
            ),
            models.CheckConstraint(
                condition=Q(end_date__isnull=True) | Q(end_date__gte=F("start_date")),
                name="tenure_ends_after_it_starts",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.office} {self.session_label}: {self.leader}"

    @property
    def is_current(self) -> bool:
        return self.end_date is None


class Alumnus(models.Model):
    """A graduated BASSA member showcased in the Faculty alumni directory."""

    full_name = models.CharField(max_length=200)
    department = models.ForeignKey(
        "faculty.Department", on_delete=models.SET_NULL, null=True, blank=True, related_name="alumni"
    )
    graduation_year = models.PositiveIntegerField(help_text="Year graduated, for example 2024")
    current_role = models.CharField(max_length=160, help_text="Current job title or postgraduate programme")
    organization = models.CharField(max_length=160, blank=True)
    former_office = models.CharField(
        max_length=160, blank=True, help_text="Optional former BASSA or departmental leadership role"
    )
    advice = models.TextField(blank=True, help_text="Short message or advice for current BASSA students.")
    photo = models.ImageField(upload_to="alumni/", blank=True)
    photo_consent = models.BooleanField(
        default=False, help_text="The photo is only shown publicly when this is ticked (NDPA 2023)."
    )
    phone = models.CharField(
        max_length=30, blank=True, help_text="Official call number, for example +2348012345678"
    )
    whatsapp = models.CharField(
        max_length=30,
        blank=True,
        help_text="WhatsApp number in international format, for example 2348012345678",
    )
    linkedin_url = models.URLField(blank=True)
    is_featured = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)
    is_sample = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = "Alumni"
        ordering = ["-is_featured", "-graduation_year", "full_name"]

    def __str__(self) -> str:
        return f"{self.full_name} (Class of {self.graduation_year})"
