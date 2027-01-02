from django.db.models import F
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.access import Public
from accounts.models import Membership
from audit.models import record
from control.permissions import require_branch
from publications.services import clean_image

from .models import Commercial, showing_now
from .serializers import CommercialSerializer

IsCreativeAdmin = require_branch("creative")


def _audiences(user) -> list[str]:
    if not user.is_authenticated:
        return ["EVERYONE"]
    bassa = hasattr(user, "student_profile") or Membership.objects.filter(user=user, status__in=("VERIFIED_BASSA_MEMBER", "ALUMNI")).exists()
    return ["EVERYONE", "BASSA" if bassa else "NON_BASSA"]


@api_view(["GET"])
@permission_classes([Public])
def showing(request):
    """What this person may be greeted with, newest first. Their phone remembers what it has shown."""
    rows = showing_now().filter(audience__in=_audiences(request.user))[:5]
    return Response(CommercialSerializer(rows, many=True, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([Public])
def count(request, pk: int):
    """{"what": "view" | "tap"}"""
    SessionAuthentication().enforce_csrf(request)
    field = {"view": "views", "tap": "taps"}.get(request.data.get("what"))
    if field is None:
        return Response({"detail": "Send view or tap."}, status=status.HTTP_400_BAD_REQUEST)
    showing_now().filter(pk=pk).update(**{field: F(field) + 1})
    return Response(status=status.HTTP_204_NO_CONTENT)


def _drop(*files) -> None:
    for file in filter(None, files):
        file.storage.delete(file.name)


@api_view(["GET", "POST"])
@permission_classes([IsCreativeAdmin])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def manage(request):
    context = {"request": request, "for_admin": True}
    if request.method == "GET":
        return Response({"results": CommercialSerializer(Commercial.objects.all()[:100], many=True, context=context).data})
    SessionAuthentication().enforce_csrf(request)
    form = CommercialSerializer(data=request.data, context=context)
    form.is_valid(raise_exception=True)
    if form.validated_data.get("image"):
        form.validated_data["image"] = clean_image(form.validated_data["image"])
    # A form sends nothing for a box that is not there, which would read as off.
    made = form.save(created_by=request.user, **({} if "is_on" in request.data else {"is_on": True}))
    record(request.user, "COMMERCIAL_CREATED", made, after={"title": made.title})
    return Response(CommercialSerializer(made, context=context).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsCreativeAdmin])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def manage_one(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    row = get_object_or_404(Commercial, pk=pk)
    if request.method == "DELETE":
        record(request.user, "COMMERCIAL_DELETED", row, before={"title": row.title})
        files = (row.image, row.video)
        row.delete()
        _drop(*files)
        return Response(status=status.HTTP_204_NO_CONTENT)
    context = {"request": request, "for_admin": True}
    form = CommercialSerializer(row, data=request.data, partial=True, context=context)
    form.is_valid(raise_exception=True)
    old = []
    for name in ("image", "video"):
        # A new file replaces the old one, and remove_media takes both away.
        if name in form.validated_data or request.data.get("remove_media"):
            old.append(type(getattr(row, name))(row, getattr(row, name).field, getattr(row, name).name) if getattr(row, name) else None)
            if name not in form.validated_data:
                form.validated_data[name] = ""
    if form.validated_data.get("image"):
        form.validated_data["image"] = clean_image(form.validated_data["image"])
    row = form.save()
    _drop(*old)
    record(request.user, "COMMERCIAL_UPDATED", row, after={"title": row.title, "is_on": row.is_on})
    return Response(CommercialSerializer(row, context=context).data)
