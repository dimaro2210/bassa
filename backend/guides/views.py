"""
Public guides API.

* GET  /api/guides/?q=&category=   published guides (S12)
* GET  /api/guides/<slug>/         one guide with its steps (S13)
* POST /api/guides/<slug>/vote/    "Was this helpful?" once per browser session
"""
from django.http import Http404
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from accounts.access import Public
from config.cache import remembered

from . import services
from .models import GuideCategory
from .serializers import GuideDetailSerializer, GuideSummarySerializer, VoteSerializer

SESSION_KEY = "guide_votes"


class VoteThrottle(SimpleRateThrottle):
    scope = "guide_vote"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


@api_view(["GET"])
@permission_classes([Public])
@remembered
def guide_list(request):
    category = request.query_params.get("category", "")
    if category and category not in GuideCategory.values:
        category = ""
    guides = services.published_guides(request.query_params.get("q", "")[:100].strip(), category)
    return Response(
        {
            "categories": [{"value": value, "label": label} for value, label in GuideCategory.choices],
            "guides": GuideSummarySerializer(guides, many=True).data,
        }
    )


@api_view(["GET"])
@permission_classes([Public])
def guide_detail(request, slug: str):
    guide = services.get_published_guide(slug)
    if guide is None:
        raise Http404("Guide not found.")
    data = GuideDetailSerializer(guide, context={"request": request}).data
    data["step_count"] = len(data["steps"])
    data["already_voted"] = slug in request.session.get(SESSION_KEY, [])
    return Response(data)


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([VoteThrottle])
def vote(request, slug: str):
    SessionAuthentication().enforce_csrf(request)
    guide = services.get_published_guide(slug)
    if guide is None:
        raise Http404("Guide not found.")
    serializer = VoteSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    voted = request.session.get(SESSION_KEY, [])
    if slug in voted:
        return Response({"detail": "You have already rated this guide."}, status=status.HTTP_409_CONFLICT)
    services.record_vote(guide, serializer.validated_data["helpful"])
    request.session[SESSION_KEY] = [*voted, slug][-50:]
    return Response({"recorded": True}, status=status.HTTP_201_CREATED)
