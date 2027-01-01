"""POST /api/privacy/requests/ : ask BASSA to remove or correct personal data (S21)."""
from rest_framework import serializers, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from accounts.access import Public

from . import services
from .models import Relationship


class RequestThrottle(SimpleRateThrottle):
    scope = "privacy_request"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class RemovalRequestSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=120, trim_whitespace=True)
    email = serializers.EmailField()
    relationship = serializers.ChoiceField(choices=Relationship.choices)
    details = serializers.CharField(min_length=10, max_length=2000, trim_whitespace=True)
    website = serializers.CharField(required=False, allow_blank=True, default="")  # spam trap

    def validate(self, data):
        if data.get("website"):
            raise serializers.ValidationError("Your request could not be sent.")
        return data


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([RequestThrottle])
def create_request(request):
    SessionAuthentication().enforce_csrf(request)
    serializer = RemovalRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    removal = services.create_request(data["full_name"], data["email"], data["relationship"], data["details"])
    return Response({"reference": removal.reference}, status=status.HTTP_201_CREATED)
