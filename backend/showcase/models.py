from django.conf import settings
from django.db import models


class SubmissionStatus(models.TextChoices):
    PENDING = "PENDING", "Pending Admin Review"
    APPROVED = "APPROVED", "Approved"
    REJECTED = "REJECTED", "Rejected"


class AppCategory(models.TextChoices):
    WEB = "WEB", "Web App / Website"
    MOBILE = "MOBILE", "Mobile App / APK"
    AI_DATA = "AI_DATA", "AI & Data Tool"
    SCIENCE = "SCIENCE", "Lab & Science Tool"
    OTHER = "OTHER", "Other Project"


class CreativeCraft(models.TextChoices):
    GRAPHIC_DESIGN = "GRAPHIC_DESIGN", "Graphic Designer"
    PHOTOGRAPHY = "PHOTOGRAPHY", "Photographer"
    VIDEO_EDITING = "VIDEO_EDITING", "Video Editor"
    CONTENT_CREATION = "CONTENT_CREATION", "Content Creator"
    FASHION = "FASHION", "Fashion Stylist"
    UI_UX = "UI_UX", "UI/UX & Web Designer"
    OTHER = "OTHER", "Creative"


class StudentProject(models.Model):
    """Student-built application, website, or project approved for the Faculty App Store."""

    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="submitted_projects",
    )
    title = models.CharField(max_length=140)
    tagline = models.CharField(max_length=180, blank=True)
    description = models.TextField()
    category = models.CharField(max_length=20, choices=AppCategory.choices, default=AppCategory.WEB)
    builder_name = models.CharField(max_length=160)
    department = models.ForeignKey(
        "faculty.Department", on_delete=models.SET_NULL, null=True, blank=True, related_name="student_projects"
    )
    student_level = models.CharField(max_length=20, blank=True, default="300L")
    tech_stack = models.CharField(
        max_length=200, blank=True, help_text="Comma-separated tools, e.g. React, Django, Flutter"
    )
    live_url = models.URLField(blank=True, help_text="Live web app or project website URL")
    download_url = models.URLField(blank=True, help_text="External download or release link (e.g. APK / Drive / GitHub)")
    download_file = models.FileField(
        upload_to="showcase/downloads/", blank=True, help_text="Optional downloadable package or APK hosted on BASSA"
    )
    source_url = models.URLField(blank=True, help_text="Optional repository or documentation link")
    contact_whatsapp = models.CharField(max_length=30, blank=True)
    icon = models.ImageField(upload_to="showcase/icons/", blank=True)
    banner = models.ImageField(upload_to="showcase/banners/", blank=True)
    photo_consent = models.BooleanField(default=True)
    status = models.CharField(
        max_length=20, choices=SubmissionStatus.choices, default=SubmissionStatus.PENDING, db_index=True
    )
    is_featured = models.BooleanField(default=False)
    is_sample = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_featured", "-created_at", "title"]

    def __str__(self) -> str:
        return f"{self.title} ({self.builder_name})"


class ProjectRecommendation(models.Model):
    """Tracks one 'Yes / Recommend' upvote per logged-in student per project."""

    project = models.ForeignKey(StudentProject, on_delete=models.CASCADE, related_name="recommendations")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="project_recommendations"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["project", "user"],
                name="unique_project_recommendation_per_user",
            )
        ]

    def __str__(self) -> str:
        return f"{self.user} -> {self.project}"


class CreativeProfile(models.Model):
    """Student creative directory entry linking directly to their social handles (no server videos)."""

    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="submitted_creatives",
    )
    full_name = models.CharField(max_length=160)
    brand_name = models.CharField(max_length=160, blank=True)
    craft = models.CharField(max_length=24, choices=CreativeCraft.choices, default=CreativeCraft.GRAPHIC_DESIGN)
    department = models.ForeignKey(
        "faculty.Department", on_delete=models.SET_NULL, null=True, blank=True, related_name="creative_profiles"
    )
    student_level = models.CharField(max_length=20, blank=True, default="300L")
    bio = models.TextField(blank=True)
    avatar = models.ImageField(upload_to="showcase/creatives/", blank=True)
    photo_consent = models.BooleanField(default=True)
    tiktok_handle = models.CharField(max_length=120, blank=True, help_text="TikTok @handle or link")
    instagram_handle = models.CharField(max_length=120, blank=True, help_text="Instagram @handle or link")
    youtube_url = models.URLField(blank=True)
    x_handle = models.CharField(max_length=120, blank=True, help_text="X / Twitter @handle or link")
    portfolio_url = models.URLField(blank=True)
    whatsapp = models.CharField(max_length=30, blank=True)
    status = models.CharField(
        max_length=20, choices=SubmissionStatus.choices, default=SubmissionStatus.PENDING, db_index=True
    )
    is_featured = models.BooleanField(default=False)
    is_sample = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_featured", "-created_at", "full_name"]

    def __str__(self) -> str:
        return f"{self.full_name} ({self.get_craft_display()})"
