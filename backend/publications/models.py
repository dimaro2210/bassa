"""
Public Information & Digital Noticeboard (replaces physical wall bills).

Software admins (superusers only) upload official school circulars, association
flyers, student organisation posters, brand announcements, and videos. Every new
publication triggers a real-time SSE notification to students in the app.
"""
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator
from django.db import models
from django.utils import timezone
from django.utils.text import slugify


class PublisherType(models.TextChoices):
    SCHOOL = "SCHOOL", "School / University"
    ASSOCIATION = "ASSOCIATION", "BASSA / Association"
    ORGANISATION = "ORGANISATION", "Student Organisation"
    BRAND = "BRAND", "Brand / Event"
    STUDENT = "STUDENT", "Student Notice"


class MediaKind(models.TextChoices):
    IMAGE = "IMAGE", "Image / Poster"
    VIDEO = "VIDEO", "Video"


class PublicPublication(models.Model):
    title = models.CharField(max_length=180)
    slug = models.SlugField(max_length=200, unique=True, blank=True)
    publisher_type = models.CharField(
        max_length=20, choices=PublisherType.choices, default=PublisherType.SCHOOL
    )
    publisher_name = models.CharField(
        max_length=140,
        help_text="Name of the school unit, association, student club, brand, or student.",
    )
    summary = models.TextField(
        max_length=1500,
        blank=True,
        help_text="Optional details, venue, date, or call to action shown with the flyer or video.",
    )
    media_kind = models.CharField(max_length=10, choices=MediaKind.choices, default=MediaKind.IMAGE)
    image = models.ImageField(upload_to="publications/images/%Y/%m/", blank=True)
    video = models.FileField(
        upload_to="publications/videos/%Y/%m/",
        blank=True,
        validators=[FileExtensionValidator(allowed_extensions=["mp4", "webm", "mov", "m4v"])],
    )
    external_link = models.URLField(blank=True, help_text="Optional official link or registration form.")
    is_pinned = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)
    is_sample = models.BooleanField(default=False)

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_publications",
    )
    published_at = models.DateTimeField(default=timezone.now, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_pinned", "-published_at", "-id"]
        indexes = [models.Index(fields=["is_published", "publisher_type", "-published_at"])]
        verbose_name = "public publication"

    def __str__(self) -> str:
        return f"{self.title} ({self.publisher_name})"

    def clean(self):
        super().clean()
        if self.media_kind == MediaKind.IMAGE and not self.image:
            raise ValidationError({"image": "Upload a poster or image when Media kind is Image / Poster."})
        if self.media_kind == MediaKind.VIDEO and not self.video:
            raise ValidationError({"video": "Upload a video file (MP4, WebM, MOV) when Media kind is Video."})

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title)[:170] or "publication"
            candidate = base
            counter = 2
            while PublicPublication.objects.filter(slug=candidate).exclude(pk=self.pk).exists():
                candidate = f"{base[:160]}-{counter}"
                counter += 1
            self.slug = candidate
        super().save(*args, **kwargs)
