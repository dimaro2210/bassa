"""Floating announcements that greet people when they open the app."""
from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone


class Commercial(models.Model):
    class Audience(models.TextChoices):
        EVERYONE = "EVERYONE", "Everyone"
        BASSA = "BASSA", "BASSA members"
        NON_BASSA = "NON_BASSA", "Non-BASSA accounts"

    class Often(models.TextChoices):
        ONCE = "ONCE", "Once"
        DAILY = "DAILY", "Once a day"
        ALWAYS = "ALWAYS", "Every time they open the app"

    title = models.CharField(max_length=80)
    text = models.CharField(max_length=300, blank=True)
    # With a video, this is its cover. Without either, the words get a design of their own.
    image = models.ImageField(upload_to="commercials/", blank=True)
    video = models.FileField(upload_to="commercials/", blank=True)
    button = models.CharField(max_length=24, blank=True)
    link = models.CharField(max_length=300, blank=True, help_text="A page of this site, such as /voting, or an https address.")
    audience = models.CharField(max_length=10, choices=Audience.choices, default=Audience.EVERYONE)
    often = models.CharField(max_length=8, choices=Often.choices, default=Often.ONCE)
    starts_at = models.DateTimeField(default=timezone.now)
    ends_at = models.DateTimeField(null=True, blank=True)
    is_on = models.BooleanField(default=True)
    views = models.PositiveIntegerField(default=0, editable=False)
    taps = models.PositiveIntegerField(default=0, editable=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, editable=False, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-starts_at", "-id"]

    def __str__(self) -> str:
        return self.title


def showing_now():
    now = timezone.now()
    return Commercial.objects.filter(Q(ends_at=None) | Q(ends_at__gt=now), is_on=True, starts_at__lte=now)
