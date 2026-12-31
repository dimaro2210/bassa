"""
Faculty, Departmental, Senate and Class Rep elections, candidate nominations,
screening, Faculty account form payments (Paystack + bank transfer), and ballots.
"""
from decimal import Decimal
import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.text import slugify

from config.storage import get_private_media_storage


DEFAULT_ELECTORAL_RULES = (
    "1. Applicants must be bonafide full-time students of the Faculty of Basic & Applied Sciences.\n"
    "2. Minimum CGPA requirements for the chosen office must be satisfied and verifiable.\n"
    "3. Applicants must upload valid clearance/academic documents and a signed character testimonial.\n"
    "4. Nomination form fee must be paid into the official BASSA Faculty account (Paystack or bank receipt).\n"
    "5. Screening decisions by the BASSA Electoral Commission are final and binding."
)


def current_session() -> str:
    """The academic session now, for example 2026/2027. It turns over in October."""
    today = timezone.localdate()
    start = today.year if today.month >= 10 else today.year - 1
    return f"{start}/{start + 1}"


class ElectionConfig(models.Model):
    """Singleton settings for Faculty payment account and electoral rules."""

    faculty_bank_name = models.CharField(max_length=120, blank=True, default="")
    faculty_account_name = models.CharField(
        max_length=200,
        blank=True,
        default="",
    )
    # Blank until an Electoral Admin enters the real account. Bank transfer stays off while it is.
    faculty_account_number = models.CharField(max_length=40, blank=True, default="")
    electoral_rules = models.TextField(default=DEFAULT_ELECTORAL_RULES)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "election configuration"
        verbose_name_plural = "election configuration"

    def __str__(self) -> str:
        return f"Faculty Account: {self.faculty_bank_name} ({self.faculty_account_number})"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Election(models.Model):
    ELECTION_TYPES = [
        ("FACULTY", "Faculty Election"),
        ("DEPARTMENTAL", "Departmental Election"),
        ("SENATE", "Senate Election"),
        ("CLASS_REP", "Class Rep Election"),
    ]

    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=200, unique=True, blank=True)
    election_type = models.CharField(max_length=20, choices=ELECTION_TYPES, default="FACULTY")
    session_label = models.CharField(max_length=40, default=current_session)
    description = models.TextField()
    nominations_open = models.BooleanField(default=True)
    voting_open = models.BooleanField(default=False)
    show_results = models.BooleanField(default=False)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    publish_announcement = models.BooleanField(
        default=False,
        help_text="Automatically publish or update an official notice on Home Announcements when saved.",
    )
    linked_announcement = models.ForeignKey(
        "faculty.Announcement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="elections",
    )
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["display_order", "-created_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(f"{self.election_type}-{self.session_label}-{self.title}")[:180]
            self.slug = base or slugify(self.title)
        super().save(*args, **kwargs)
        if self.publish_announcement:
            self.sync_announcement()

    def sync_announcement(self):
        from faculty.models import Announcement

        stage = "Voting Live" if self.voting_open else ("Nominations Open" if self.nominations_open else "Electoral Update")
        ann_title = f"{self.title}: {stage}"
        ann_body = (
            f"{self.description}\n\n"
            f"Session: {self.session_label}. Visit the Voting section to view electoral offices, "
            f"submit candidate applications with form payment, or cast your vote."
        )
        if self.linked_announcement_id:
            Announcement.objects.filter(pk=self.linked_announcement_id).update(
                title=ann_title[:200],
                body=ann_body,
                is_published=True,
            )
        else:
            ann = Announcement.objects.create(
                title=ann_title[:200],
                body=ann_body,
                published_at=timezone.now(),
                is_published=True,
            )
            Election.objects.filter(pk=self.pk).update(linked_announcement=ann)
            self.linked_announcement = ann

    def __str__(self) -> str:
        return f"{self.title} ({self.get_election_type_display()})"


class ElectoralPosition(models.Model):
    election = models.ForeignKey(Election, on_delete=models.CASCADE, related_name="positions")
    department = models.ForeignKey(
        "faculty.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="electoral_positions",
        help_text="Required for Departmental Election positions; leave blank for Faculty/Senate wide seats.",
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    level_requirement = models.CharField(max_length=100, default="200L - 400L")
    min_cgpa = models.DecimalField(max_digits=3, decimal_places=2, default=Decimal("3.00"))
    form_fee_naira = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("5000.00"))
    rules = models.TextField(blank=True, help_text="Optional position-specific guidelines.")
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["display_order", "title"]

    def __str__(self) -> str:
        dept = f" — {self.department.name}" if self.department else ""
        return f"{self.title}{dept} ({self.election.session_label})"


class CandidateApplication(models.Model):
    OFFICE_STATUS = [
        ("NONE", "Not holding any past or current office"),
        ("PAST", "Held a past BASSA / departmental office"),
        ("CURRENT", "Currently holding an office"),
    ]
    PAYMENT_METHOD = [
        ("PAYSTACK", "Paystack Online"),
        ("BANK_TRANSFER", "Faculty Bank Transfer"),
    ]
    PAYMENT_STATUS = [
        ("PENDING", "Pending Verification"),
        ("PAID", "Paid & Verified"),
        ("FAILED", "Failed"),
    ]
    SCREENING_STATUS = [
        ("PENDING", "Pending Screening"),
        ("APPROVED", "Approved for Ballot"),
        ("REJECTED", "Rejected"),
    ]

    applicant = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="electoral_applications",
    )
    position = models.ForeignKey(
        ElectoralPosition,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    full_name = models.CharField(max_length=200)
    matric_number = models.CharField(max_length=40)
    department = models.ForeignKey(
        "faculty.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="candidate_applications",
    )
    student_class = models.CharField(max_length=20, help_text="For example 300L or 400L.")
    cgpa = models.DecimalField(max_digits=3, decimal_places=2)
    office_status = models.CharField(max_length=20, choices=OFFICE_STATUS, default="NONE")
    prior_office_details = models.CharField(
        max_length=240,
        blank=True,
        help_text="Name of past or current office held and session.",
    )
    reasons_to_apply = models.TextField(help_text="Manifesto and reasons for contesting.")

    photo = models.ImageField(upload_to="elections/candidates/", blank=True)
    supporting_document = models.FileField(
        upload_to="elections/documents/",
        storage=get_private_media_storage,
        blank=True,
        help_text="Academic clearance, result slip, or student ID.",
    )
    testimonial = models.FileField(
        upload_to="elections/testimonials/",
        storage=get_private_media_storage,
        blank=True,
        help_text="HOD or academic adviser character testimonial.",
    )
    accepted_rules = models.BooleanField(default=False)

    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHOD, default="BANK_TRANSFER")
    payment_reference = models.CharField(max_length=100, unique=True, blank=True)
    amount_naira = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS, default="PENDING")
    payment_receipt = models.FileField(upload_to="elections/receipts/", storage=get_private_media_storage, blank=True)
    paid_to_account = models.CharField(max_length=250, blank=True)

    screening_status = models.CharField(max_length=20, choices=SCREENING_STATUS, default="PENDING")
    screening_notes = models.TextField(blank=True)
    screened_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        self.matric_number = self.matric_number.strip().upper()
        if not self.payment_reference:
            self.payment_reference = f"BASSA-EL-{uuid.uuid4().hex[:10].upper()}"
        if not self.amount_naira and self.position_id:
            self.amount_naira = self.position.form_fee_naira
        super().save(*args, **kwargs)

    @property
    def is_eligible_for_ballot(self) -> bool:
        return self.screening_status == "APPROVED" and self.payment_status == "PAID"

    def __str__(self) -> str:
        return f"{self.full_name} ({self.matric_number}) -> {self.position.title}"


class Vote(models.Model):
    voter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="election_votes",
    )
    position = models.ForeignKey(
        ElectoralPosition,
        on_delete=models.CASCADE,
        related_name="votes",
    )
    candidate = models.ForeignKey(
        CandidateApplication,
        on_delete=models.CASCADE,
        related_name="votes_received",
    )
    cast_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cast_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["voter", "position"],
                name="one_vote_per_voter_per_position",
            )
        ]

    def __str__(self) -> str:
        return f"{self.voter} voted {self.candidate.full_name} ({self.position.title})"
