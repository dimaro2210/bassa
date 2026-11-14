"""
Blog (blueprint screens S19, S20 and admin D2 content list, D4 review queue).

Posts follow the shared content workflow (content.workflow). The body is
plain text: a blank line starts a new paragraph. No HTML is stored or
rendered, so a post can never inject scripts into the site.
"""
from django.conf import settings
from django.db import models
from django.utils.text import slugify

from content.workflow import ContentStatus


class BlogCategory(models.Model):
    name = models.CharField(max_length=60, unique=True)
    slug = models.SlugField(max_length=60, unique=True, blank=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "name"]
        verbose_name_plural = "blog categories"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name


class BlogPost(models.Model):
    title = models.CharField(max_length=160)
    slug = models.SlugField(max_length=160, unique=True, blank=True)
    excerpt = models.CharField(max_length=300, help_text="One or two sentences for the post card.")
    body = models.TextField(help_text="Plain text. Leave a blank line between paragraphs.")
    category = models.ForeignKey(BlogCategory, on_delete=models.PROTECT, related_name="posts")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="blog_posts"
    )
    author_display = models.CharField(
        max_length=120, blank=True, help_text="Name shown on the post. Leave empty to use the author's name."
    )
    cover_image = models.ImageField(upload_to="blog/", blank=True, help_text="Compress it first: under 300 KB.")
    cover_alt = models.CharField(max_length=250, blank=True, help_text="Describe the image. Required with a cover image.")
    is_sample = models.BooleanField(default=False, help_text="Tick for placeholder posts. They show a 'Sample' label.")
    status = models.CharField(max_length=20, choices=ContentStatus.choices, default=ContentStatus.DRAFT)
    published_at = models.DateTimeField(null=True, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-published_at", "-created_at"]
        indexes = [models.Index(fields=["status", "published_at"])]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.title)[:160]
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.title

    @property
    def byline(self) -> str:
        if self.author_display:
            return self.author_display
        if self.author:
            return self.author.get_full_name() or self.author.get_username()
        return "BASSA"
