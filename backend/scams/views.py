from rest_framework.decorators import api_view
from rest_framework.response import Response

from . import services
from .serializers import FeeScheduleSerializer, PaymentChannelSerializer, RedFlagSerializer


@api_view(["GET"])
def scam_awareness(request):
    """Everything the Scam Alert page needs, in one request (it is cached offline later)."""
    schedule = services.current_fee_schedule()
    return Response(
        {
            "schedule": FeeScheduleSerializer(schedule).data if schedule else None,
            "channels": PaymentChannelSerializer(services.published_channels(), many=True).data,
            "red_flags": RedFlagSerializer(services.red_flags(), many=True).data,
        }
    )
