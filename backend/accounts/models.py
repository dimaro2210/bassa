from django.conf import settings
from django.db import models
from django.utils import timezone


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
    email_verified = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["matric_number"]

    def save(self, *args, **kwargs):
        self.matric_number = self.matric_number.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.matric_number} ({self.user.get_full_name() or self.user.email})"


class StudentRecord(models.Model):
    """One row of the official student list, uploaded by the Electoral Admin."""

    matric_number = models.CharField(max_length=40, unique=True)
    full_name = models.CharField(max_length=200)
    email = models.EmailField(blank=True)
    department = models.ForeignKey(
        "faculty.Department", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["matric_number"]

    def __str__(self) -> str:
        return self.matric_number


class Membership(models.Model):
    """Whether this account belongs to a BASSA member. Separate from roles: it grants no admin power."""

    class Status(models.TextChoices):
        UNVERIFIED = "UNVERIFIED", "Non-BASSA"
        PENDING = "PENDING_REVIEW", "Waiting to be checked"
        VERIFIED = "VERIFIED_BASSA_MEMBER", "Verified BASSA member"
        REJECTED = "REJECTED", "Not verified"
        ALUMNI = "ALUMNI", "Alumni"

    class Method(models.TextChoices):
        STUDENT_LIST = "STUDENT_LIST", "Official student list"
        ADMIN = "ADMIN", "Checked by an admin"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="membership")
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.UNVERIFIED, db_index=True)
    # What they said. The number an account really holds is unique, on StudentProfile.
    claimed_matric = models.CharField(max_length=40, blank=True)
    method = models.CharField(max_length=14, choices=Method.choices, blank=True)
    reason = models.CharField(max_length=300, blank=True)
    requested_at = models.DateTimeField(null=True, blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )

    def __str__(self) -> str:
        return f"Membership({self.user_id}, {self.status})"


class EmailCode(models.Model):
    """A sign-up code for an address that has no account yet. Kept for a day."""

    email = models.EmailField(db_index=True)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Notice(models.Model):
    """One in-app notification."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notices")
    kind = models.CharField(max_length=30)
    text = models.CharField(max_length=500)
    link = models.CharField(max_length=200)
    in_admin = models.BooleanField(default=False, help_text="The link is a page of the admin panel.")
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["user", "is_read"])]


class AdminAccountMeta(models.Model):
    """Tracks temporary password onboarding and title for branch admin accounts."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="admin_meta",
    )
    branch_title = models.CharField(
        max_length=120,
        blank=True,
        help_text="For example Electoral Chairman, Creative Lead, or Safety Officer.",
    )
    must_change_password = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    temp_password_issued_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"AdminMeta({self.user.email or self.user.username})"


class InvitationQuerySet(models.QuerySet):
    def waiting(self):
        return self.filter(outcome=AdminInvitation.Outcome.WAITING, expires_at__gt=timezone.now())


class AdminInvitation(models.Model):
    """An offer of an admin role. Accepting adds the role to the person's own account."""

    class Role(models.TextChoices):
        # The labels are the group names in accounts/roles.py.
        CREATIVE_ADMIN = "CREATIVE_ADMIN", "Creative Admin"
        ALERT_ADMIN = "ALERT_ADMIN", "Alert Admin"
        ELECTORAL_ADMIN = "ELECTORAL_ADMIN", "Electoral Admin"
        SUPER_ADMIN = "SUPER_ADMIN", "Super admin"

    class Outcome(models.TextChoices):
        WAITING = "WAITING", "Waiting"
        ACCEPTED = "ACCEPTED", "Accepted"
        DECLINED = "DECLINED", "Turned down"
        CANCELLED = "CANCELLED", "Cancelled"

    DOES = {
        "CREATIVE_ADMIN": "the feed, blog, notices, guides and showcase",
        "ALERT_ADMIN": "safety reports, Student Voice and scam warnings",
        "ELECTORAL_ADMIN": "elections, candidates, payments and the list of voters",
        "SUPER_ADMIN": "everything on the site, and the other admins",
    }

    email = models.EmailField()
    # Empty until somebody with that address has an account.
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True, related_name="admin_invitations"
    )
    role = models.CharField(max_length=20, choices=Role.choices)
    invited_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    outcome = models.CharField(max_length=10, choices=Outcome.choices, default=Outcome.WAITING)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    objects = InvitationQuerySet.as_manager()

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["email", "outcome"])]

    def __str__(self) -> str:
        return f"{self.get_role_display()} invitation ({self.get_outcome_display()})"

    @property
    def does(self) -> str:
        return self.DOES[self.role]

    def close(self, outcome: str, user=None) -> None:
        self.outcome = outcome
        self.user = user or self.user
        self.save(update_fields=["outcome", "user"])


class UserProfile(models.Model):
    """Universal profile details (avatar, bio, contact) for any BASSA account."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    # The public @name. See accounts/handles.py.
    handle = models.CharField(max_length=30, unique=True, null=True, blank=True)
    avatar = models.ImageField(upload_to="profiles/avatars/", blank=True)
    cover_image = models.ImageField(upload_to="profiles/covers/", blank=True)
    bio = models.TextField(max_length=500, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    whatsapp = models.CharField(max_length=30, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"Profile({self.user.email or self.user.username})"


class Follow(models.Model):
    """One person follows another."""

    follower = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="follows")
    followed = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="followed_by")
    # Whether the followed person has seen the notification.
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.UniqueConstraint(fields=["follower", "followed"], name="one_follow_each"),
            models.CheckConstraint(condition=~models.Q(follower=models.F("followed")), name="no_self_follow"),
        ]


class ProfileView(models.Model):
    """The last time someone opened a profile. Its owner sees only how many people, never who."""

    person = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile_views")
    visitor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    seen_at = models.DateTimeField()
    is_read = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "visitor"], name="one_profile_view_each")]
        indexes = [models.Index(fields=["person", "seen_at"])]


class AccountActivity(models.Model):
    """When someone last had the site open. Only the latest time is kept, never a history."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="activity")
    last_seen = models.DateTimeField(db_index=True)

    def __str__(self) -> str:
        return f"{self.user_id}: {self.last_seen:%Y-%m-%d %H:%M}"


class AccountOTP(models.Model):
    """Short-lived hashed 6-digit OTP for email verification and password reset."""

    PURPOSE_CHOICES = [
        ("VERIFY_EMAIL", "Verify email address"),
        ("PASSWORD_RESET", "Reset password"),
        ("ADMIN_ACCESS", "Open the admin page"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="account_otps",
    )
    purpose = models.CharField(max_length=24, choices=PURPOSE_CHOICES, db_index=True)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "purpose", "used_at"])]

    def __str__(self) -> str:
        return f"OTP({self.purpose}, user={self.user_id})"


class Passkey(models.Model):
    """
    Sign-in with the fingerprint, face or screen lock of one device. That check happens
    on the device: what is kept here is a public key, which cannot be used to sign in.
    """

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="passkeys")
    credential_id = models.CharField(max_length=1400, unique=True)
    public_key = models.BinaryField()
    sign_count = models.PositiveBigIntegerField(default=0)
    device = models.CharField(max_length=60)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self) -> str:
        return f"{self.device} (user={self.user_id})"


class AccountMark(models.Model):
    """What an admin did or noted about an account. Only Super admins see these together."""

    class Kind(models.TextChoices):
        FLAG = "FLAG", "Flagged"
        WARNING = "WARNING", "Warned"
        NOTE = "NOTE", "Private note"
        MESSAGE = "MESSAGE", "Message sent"
        EMAIL = "EMAIL", "Email sent"

    person = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="marks")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    text = models.TextField(max_length=3200)
    by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    # A flag stays until somebody takes it off.
    cleared_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]
