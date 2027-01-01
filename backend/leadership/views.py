"""Public, read-only leadership API. Changes happen only in the admin (D8)."""
from django.http import Http404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.access import Public
from config.cache import remembered

from . import services
from .serializers import (
    AlumnusSerializer,
    CurrentOfficeSerializer,
    LeaderDetailSerializer,
    OfficeHistorySerializer,
    TenureSerializer,
)


def ctx(request):
    return {"request": request}


@api_view(["GET"])
@permission_classes([Public])
@remembered
def current_leaders(request):
    """S9 "Current": every active office with its current holder (or null if vacant)."""
    offices = services.offices_with_current_holder()
    return Response(CurrentOfficeSerializer(offices, many=True, context=ctx(request)).data)


@api_view(["GET"])
@remembered
def past_leaders(request):
    """S9 "Past": every closed tenure, newest first."""
    return Response(TenureSerializer(services.past_tenures(), many=True, context=ctx(request)).data)


@api_view(["GET"])
@remembered
def office_history(request, slug: str):
    """S10: one office and every tenure, newest first."""
    office = services.get_office_with_history(slug)
    if office is None:
        raise Http404("Office not found.")
    return Response(OfficeHistorySerializer(office, context=ctx(request)).data)


@api_view(["GET"])
@remembered
def leader_profile(request, pk: int):
    """S11: one leader and every office they have held."""
    leader = services.get_leader(pk)
    if leader is None:
        raise Http404("Leader not found.")
    return Response(LeaderDetailSerializer(leader, context=ctx(request)).data)


@api_view(["GET"])
@remembered
def alumni_list(request):
    """Public directory of graduated BASSA alumni, filterable by query, department, and year."""
    query = request.query_params.get("q", "").strip()[:80]
    department = request.query_params.get("department", "").strip()[:60]
    year = request.query_params.get("year", "").strip()[:10]
    alumni = services.alumni_directory(query=query, department_slug=department, year=year)
    return Response(
        {
            "years": services.alumni_years(),
            "results": AlumnusSerializer(alumni, many=True, context=ctx(request)).data,
        }
    )
