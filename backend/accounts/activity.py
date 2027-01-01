"""Who is on the site now. Marked by the live stream, which every open page keeps renewing."""
from datetime import timedelta

from django.db import IntegrityError
from django.utils import timezone

from .models import AccountActivity

# The live stream reconnects about every 28 seconds.
ONLINE_WINDOW = timedelta(seconds=90)


def mark_seen(user) -> None:
    if not user or not user.is_authenticated:
        return
    now = timezone.now()
    if AccountActivity.objects.filter(user_id=user.pk).update(last_seen=now):
        return
    try:
        AccountActivity.objects.create(user_id=user.pk, last_seen=now)
    except IntegrityError:
        pass  # another tab marked it at the same moment
