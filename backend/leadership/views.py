"""Public, read-only leadership API. Changes happen only in the admin (D8)."""
from django.http import Http404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from . import services
from .serializers import (
    CurrentOfficeSerializer,
    LeaderDetailSerializer,
    OfficeHistorySerializer,
    TenureSerializer,
)


def ctx(request):
    return {"request": request}


@api_view(["GET"])
def current_leaders(request):
    """S9 "Current": every active office with its current holder (or null if vacant)."""
    offices = services.offices_with_current_holder()
    return Response(CurrentOfficeSerializer(offices, many=True, context=ctx(request)).data)


@api_view(["GET"])
def past_leaders(request):
    """S9 "Past": every closed tenure, newest first."""
    return Response(TenureSerializer(services.past_tenures(), many=True, context=ctx(request)).data)


@api_view(["GET"])
def office_history(request, slug: str):
    """S10: one office and every tenure, newest first."""
    office = services.get_office_with_history(slug)
    if office is None:
        raise Http404("Office not found.")
    return Response(OfficeHistorySerializer(office, context=ctx(request)).data)


@api_view(["GET"])
def leader_profile(request, pk: int):
    """S11: one leader and every office they have held."""
    leader = services.get_leader(pk)
    if leader is None:
        raise Http404("Leader not found.")
    return Response(LeaderDetailSerializer(leader, context=ctx(request)).data)
