"""Read queries for the scam awareness page."""
from django.db.models import QuerySet

from .models import FeeSchedule, PaymentChannel, RedFlag


def current_fee_schedule() -> FeeSchedule | None:
    return FeeSchedule.objects.filter(is_current=True).prefetch_related("fees").first()


def published_channels() -> QuerySet[PaymentChannel]:
    return PaymentChannel.objects.filter(is_published=True)


def red_flags() -> QuerySet[RedFlag]:
    return RedFlag.objects.all()
