"""Report an account, and ask for help."""
from django.db import IntegrityError, transaction
from rest_framework import serializers, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from accounts.access import Public, SignedIn
from accounts.follows import find_person, name_of
from accounts.handles import ASSOCIATION
from accounts.notices import tell_super_admins
from publications.models import PublicPublication

from .models import AccountReport, HelpMessage


class SupportThrottle(SimpleRateThrottle):
    """Per account, or per address for visitors."""

    scope = "support"

    def get_cache_key(self, request, view):
        who = f"user-{request.user.pk}" if request.user.is_authenticated else self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": who}


class ReportSerializer(serializers.Serializer):
    reason = serializers.ChoiceField(choices=AccountReport.Reason.choices)
    details = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    post = serializers.SlugField(max_length=200, required=False, allow_blank=True, default="")

    def validate(self, data):
        if data["reason"] == AccountReport.Reason.OTHER and len(data["details"]) < 5:
            raise serializers.ValidationError({"details": "Tell us what is wrong."})
        return data


@api_view(["POST"])
@permission_classes([SignedIn])
@throttle_classes([SupportThrottle])
def report_account(request, handle: str):
    if handle.lower() == ASSOCIATION:
        return Response({"detail": "Use Help and support for a problem with BASSA itself."}, status=status.HTTP_400_BAD_REQUEST)
    person = find_person(handle).user
    if person.pk == request.user.pk:
        return Response({"detail": "You cannot report yourself."}, status=status.HTTP_400_BAD_REQUEST)
    serializer = ReportSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    try:
        with transaction.atomic():
            AccountReport.objects.create(
                person=person,
                reporter=request.user,
                reason=data["reason"],
                details=data["details"],
                post=PublicPublication.objects.filter(slug=data["post"], uploaded_by=person).first() if data["post"] else None,
            )
    except IntegrityError:
        return Response({"detail": "You already reported this account. An admin will look at it."}, status=status.HTTP_409_CONFLICT)
    tell_super_admins("ACCOUNT_REPORT", f"{name_of(person)}'s account was reported", "/super/reports")
    return Response({"detail": "Thank you. An admin will look at it."}, status=status.HTTP_201_CREATED)


class HelpSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    topic = serializers.ChoiceField(choices=HelpMessage.Topic.choices)
    message = serializers.CharField(min_length=10, max_length=2000)
    website = serializers.CharField(required=False, allow_blank=True, default="")  # spam trap

    def validate(self, data):
        if data.pop("website"):
            raise serializers.ValidationError("Your message could not be sent.")
        user = self.context["user"]
        if user.is_authenticated:
            # Always who they really are, whatever was typed.
            data["name"], data["email"] = name_of(user), user.email or data["email"]
        if not data["name"]:
            raise serializers.ValidationError({"name": "Enter your name."})
        if not data["email"]:
            raise serializers.ValidationError({"email": "Enter an email we can reply to."})
        return data


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([SupportThrottle])
def ask_for_help(request):
    SessionAuthentication().enforce_csrf(request)
    serializer = HelpSerializer(data=request.data, context={"user": request.user})
    serializer.is_valid(raise_exception=True)
    message = HelpMessage.objects.create(
        user=request.user if request.user.is_authenticated else None, **serializer.validated_data
    )
    tell_super_admins("HELP", f"{message.name} asked for help: {message.get_topic_display().lower()}", "/super/help")
    return Response({"detail": "We got your message."}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([SignedIn])
def my_messages(request):
    """What I asked, with the replies."""
    return Response(
        {
            "results": [
                {
                    "id": m.pk,
                    "topic": m.get_topic_display(),
                    "message": m.message,
                    "reply": m.reply,
                    "replied_at": m.replied_at,
                    "created_at": m.created_at,
                }
                for m in HelpMessage.objects.filter(user=request.user)[:20]
            ]
        }
    )
