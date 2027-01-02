"""
Public Information: the faculty's social feed and noticeboard.

Anyone signed in can post under their own name. Official information (school,
association and student organisation notices) comes only from content managers,
and only official posts send every student a notification.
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


# Speaks for an institution, so only a content manager may post it.
OFFICIAL_TYPES = (PublisherType.SCHOOL, PublisherType.ASSOCIATION, PublisherType.ORGANISATION)


class MediaKind(models.TextChoices):
    TEXT = "TEXT", "Text only"
    IMAGE = "IMAGE", "Image / Poster"
    VIDEO = "VIDEO", "Video"


class Hashtag(models.Model):
    """One #tag, kept in small letters so #BASSA and #bassa are the same."""

    name = models.CharField(max_length=50, unique=True)

    def __str__(self) -> str:
        return f"#{self.name}"


class PublicPublication(models.Model):
    title = models.CharField(max_length=180)
    auto_title = models.BooleanField(
        default=False,
        editable=False,
        help_text="The title was made from the text of a social post, so it is not shown as a heading.",
    )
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
    # How many photos show in the feed before "+3". The rest open full screen.
    grid = models.PositiveSmallIntegerField(default=4, choices=[(n, str(n)) for n in range(2, 7)])
    video = models.FileField(
        upload_to="publications/videos/%Y/%m/",
        blank=True,
        validators=[FileExtensionValidator(allowed_extensions=["mp4", "webm", "mov", "m4v"])],
    )
    # A student's video goes after this, so storage does not fill up. Official ones have none.
    video_until = models.DateTimeField(null=True, blank=True, editable=False, db_index=True)
    location = models.CharField(max_length=80, blank=True, help_text="The name of a place, chosen by the author. Never a position.")
    external_link = models.URLField(blank=True, help_text="Optional official link or registration form.")
    tags = models.ManyToManyField(Hashtag, blank=True, editable=False, related_name="publications")
    is_pinned = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)
    # Hidden by its own author, who may show it again. A post an admin hid has this off.
    hidden_by_author = models.BooleanField(default=False, editable=False)
    edited_at = models.DateTimeField(null=True, blank=True, editable=False)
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

    @property
    def is_official(self) -> bool:
        return self.publisher_type in OFFICIAL_TYPES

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


class PublicationPhoto(models.Model):
    """The second photo onwards. The first is the post's own `image`."""

    publication = models.ForeignKey(PublicPublication, on_delete=models.CASCADE, related_name="photos")
    image = models.ImageField(upload_to="publications/images/%Y/%m/")

    class Meta:
        ordering = ["id"]


class PublicationReaction(models.Model):
    """One signed-in person's mark on a publication. Subclasses allow one each."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


class PublicationLike(PublicationReaction):
    publication = models.ForeignKey(PublicPublication, on_delete=models.CASCADE, related_name="likes")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["publication", "user"], name="one_publication_like_each")]


class PublicationSave(PublicationReaction):
    """A private bookmark: only its owner ever sees it."""

    publication = models.ForeignKey(PublicPublication, on_delete=models.CASCADE, related_name="saves")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["publication", "user"], name="one_publication_save_each")]


class PublicationView(PublicationReaction):
    """Somebody saw this post. Once each, and never its own author. Only the author is told how many."""

    publication = models.ForeignKey(PublicPublication, on_delete=models.CASCADE, related_name="views")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["publication", "user"], name="one_publication_view_each")]


class PublicationComment(models.Model):
    publication = models.ForeignKey(PublicPublication, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="publication_comments"
    )
    body = models.TextField(max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self) -> str:
        return f"{self.author}: {self.body[:60]}"


class Mention(models.Model):
    """Somebody wrote this person's @name in a post or a comment."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="mentions")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, related_name="+")
    publication = models.ForeignKey(PublicPublication, on_delete=models.CASCADE, related_name="mentions")
    # Empty when the mention is in the post itself.
    comment = models.ForeignKey(
        PublicationComment, on_delete=models.CASCADE, null=True, blank=True, related_name="mentions"
    )
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["user", "is_read"])]
