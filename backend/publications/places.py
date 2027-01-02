"""
The name of the place somebody is in, for a post.

Asked only when a person taps Add location. The position is made rough (about a
kilometre) before OpenStreetMap is asked for its name, and is never kept: a post
holds only the words, which its author sees first and can change or remove.
"""
import json
import logging
import urllib.request
from urllib.parse import urlencode

from django.conf import settings
from django.core.cache import cache
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response

from accounts.access import SignedIn

from .tagging import SuggestionThrottle

logger = logging.getLogger(__name__)
TYPE_IT = "We could not find the name of this place. Type it instead."


def _name(answer: dict) -> str:
    parts = answer.get("address") or {}
    near = next((parts[k] for k in ("village", "town", "suburb", "city", "municipality", "county") if parts.get(k)), "")
    return ", ".join(dict.fromkeys(p for p in (near, parts.get("state") or parts.get("country")) if p))[:80]


def place_name(lat: float, lon: float) -> str:
    key = f"place:{lat}:{lon}"
    name = cache.get(key)
    if name is None:
        # OpenStreetMap allows one question a second.
        if not cache.add("place:busy", 1, 1):
            return ""
        query = urlencode({"format": "jsonv2", "lat": lat, "lon": lon, "zoom": 14, "accept-language": "en"})
        request = urllib.request.Request(
            f"https://nominatim.openstreetmap.org/reverse?{query}", headers={"User-Agent": f"BASSA student portal ({settings.SITE_URL})"}
        )
        try:
            with urllib.request.urlopen(request, timeout=8) as response:
                name = _name(json.loads(response.read()))
        except (OSError, ValueError):
            logger.warning("OpenStreetMap did not answer")
            return ""
        cache.set(key, name, 24 * 3600)
    return name


@api_view(["POST"])
@permission_classes([SignedIn])
@throttle_classes([SuggestionThrottle])
def find_place(request):
    """POST, so the position never appears in an address or a server log."""
    try:
        lat, lon = round(float(request.data.get("lat")), 2), round(float(request.data.get("lon")), 2)
    except (TypeError, ValueError, OverflowError):
        return Response({"detail": TYPE_IT}, status=status.HTTP_400_BAD_REQUEST)
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return Response({"detail": TYPE_IT}, status=status.HTTP_400_BAD_REQUEST)
    name = place_name(lat, lon)
    if not name:
        return Response({"detail": TYPE_IT}, status=status.HTTP_404_NOT_FOUND)
    return Response({"name": name})
