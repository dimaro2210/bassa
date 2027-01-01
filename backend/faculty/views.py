"""
Public, read-only API for the faculty hub. Writes happen only in /django-admin/.
"""
from django.http import Http404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from leadership.models import Tenure

from accounts.access import Public
from config.cache import remembered

from . import services
from .models import SiteContact
from .serializers import (
    AnnouncementSerializer,
    ConstitutionSerializer,
    DepartmentDetailSerializer,
    DepartmentListSerializer,
    FacultyProfileSerializer,
    HistoryEventSerializer,
    StaffDetailSerializer,
    StaffSummarySerializer,
)

SITE_CONTACT_FIELDS = ("email", "whatsapp_group_url", "whatsapp_channel_url", "tiktok_url")


def ctx(request):
    return {"request": request}


@api_view(["GET"])
@permission_classes([Public])
@remembered
def faculty_profile(request):
    profile = services.get_profile()
    if profile is None:
        raise Http404("Faculty profile has not been created yet.")
    return Response(
        {
            "profile": FacultyProfileSerializer(profile, context=ctx(request)).data,
            "history": HistoryEventSerializer(services.list_history(), many=True).data,
        }
    )


@api_view(["GET"])
@permission_classes([Public])
@remembered
def department_list(request):
    data = DepartmentListSerializer(services.list_departments(), many=True, context=ctx(request))
    return Response(data.data)


@api_view(["GET"])
@remembered
def department_detail(request, slug: str):
    department = services.get_department(slug)
    if department is None:
        raise Http404("Department not found.")
    return Response(DepartmentDetailSerializer(department, context=ctx(request)).data)


@api_view(["GET"])
@permission_classes([Public])
@remembered
def site_contact(request):
    """Official links, plus whoever holds the welfare office now."""
    contact = SiteContact.get_solo()
    welfare = Tenure.objects.filter(
        office__slug="director-of-welfare", end_date__isnull=True
    ).select_related("leader").first()
    return Response(
        {
            **{field: getattr(contact, field) for field in SITE_CONTACT_FIELDS},
            "voting_live": contact.voting_live,
            "welfare_name": welfare.leader.full_name if welfare else "",
            "welfare_whatsapp": (welfare.leader.whatsapp or welfare.leader.phone) if welfare else "",
        }
    )


@api_view(["GET"])
@remembered
def staff_list(request):
    staff = services.search_staff(
        query=request.query_params.get("q", "")[:100],
        department_slug=request.query_params.get("department", "")[:200],
    )
    return Response(StaffSummarySerializer(staff, many=True, context=ctx(request)).data)


@api_view(["GET"])
@remembered
def staff_detail(request, pk: int):
    member = services.published_staff().filter(pk=pk).first()
    if member is None:
        raise Http404("Staff member not found.")
    return Response(StaffDetailSerializer(member, context=ctx(request)).data)


@api_view(["GET"])
@permission_classes([Public])
@remembered
def announcement_list(request):
    try:
        limit = max(1, min(int(request.query_params.get("limit", 3)), 20))
    except ValueError:
        limit = 3
    data = AnnouncementSerializer(services.latest_announcements(limit), many=True)
    return Response(data.data)


@api_view(["GET"])
@remembered
def constitution(request):
    version = services.current_constitution()
    if version is None:
        raise Http404("No constitution has been published yet.")
    return Response(ConstitutionSerializer(version, context=ctx(request)).data)


@api_view(["GET"])
@permission_classes([Public])
@remembered
def stats(request):
    return Response(services.hub_stats())


@api_view(["GET"])
def search(request):
    query = request.query_params.get("q", "")[:100]
    groups = services.site_search(query)
    # Guides and leaders live in their own apps; imported here to keep search in one endpoint.
    from blog.serializers import PostSummarySerializer
    from blog.services import search_posts
    from guides.serializers import GuideSummarySerializer
    from guides.services import searchable_guides
    from leadership.serializers import LeaderRefSerializer
    from leadership.services import search_leaders

    q = query.strip()
    guides = searchable_guides(q)[:5] if q else []
    leaders = search_leaders(q)[:5] if q else []
    posts = search_posts(q)[:5] if q else []
    return Response(
        {
            "query": query,
            "guides": GuideSummarySerializer(guides, many=True).data,
            "leaders": LeaderRefSerializer(leaders, many=True, context=ctx(request)).data,
            "posts": PostSummarySerializer(posts, many=True, context=ctx(request)).data,
            "departments": DepartmentListSerializer(
                groups["departments"], many=True, context=ctx(request)
            ).data,
            "staff": StaffSummarySerializer(groups["staff"], many=True, context=ctx(request)).data,
            "announcements": AnnouncementSerializer(groups["announcements"], many=True).data,
        }
    )
