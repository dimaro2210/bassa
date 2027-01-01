"""Software / Super Admin exclusive endpoints (Public Info mgmt, Tenures, Faculty, Privacy, Audit)."""
from datetime import date

from django.core.exceptions import ValidationError as DjangoValidationError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from audit.models import AuditLog, record
from faculty.models import Department, FacultyProfile, SiteContact, StaffMember
from faculty.views import SITE_CONTACT_FIELDS
from leadership import services as leadership_services
from leadership.models import Alumnus, Leader, Office
from privacy import services as privacy_services
from privacy.models import RemovalRequest, RequestStatus
from publications import services as pub_services
from publications.models import PublicPublication
from publications.serializers import PublicPublicationSerializer
from publications.tagging import save_tags

from .permissions import IsSuperAdmin


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def software_publications(request):
    items = PublicPublication.objects.select_related("uploaded_by__profile").prefetch_related("photos").order_by("-is_pinned", "-published_at")
    return Response({"results": PublicPublicationSerializer(items, many=True, context={"request": request}).data})


@api_view(["PATCH", "DELETE"])
@permission_classes([IsSuperAdmin])
def software_publication_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    pub = get_object_or_404(PublicPublication, pk=pk)
    if request.method == "DELETE":
        pub_services.delete_publication(pub, request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
    if "is_pinned" in request.data:
        pub.is_pinned = bool(request.data["is_pinned"])
    if "is_published" in request.data:
        pub.is_published = bool(request.data["is_published"])
    if "title" in request.data and str(request.data["title"]).strip():
        pub.title = str(request.data["title"]).strip()[:180]
    if "summary" in request.data:
        pub.summary = str(request.data["summary"]).strip()[:1500]
    pub.save()
    save_tags(pub)
    if pub.is_published:
        pub_services.notify_publication_created()
    return Response(PublicPublicationSerializer(pub, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def software_faculty_overview(request):
    profile = FacultyProfile.objects.first()
    departments = Department.objects.order_by("display_order", "name")
    staff = StaffMember.objects.select_related("department").order_by("department__display_order", "-is_hod", "full_name")
    return Response(
        {
            "profile": {
                "id": profile.pk,
                "name": profile.name,
                "association_name": profile.association_name,
                "tagline": profile.tagline,
                "dean_name": profile.dean_name,
                "dean_message": profile.dean_message,
            }
            if profile
            else None,
            "departments": [
                {
                    "id": d.pk,
                    "name": d.name,
                    "slug": d.slug,
                    "short_description": d.short_description,
                    "contact_email": d.contact_email,
                    "contact_phone": d.contact_phone,
                    "office_location": d.office_location,
                }
                for d in departments
            ],
            "staff": [
                {
                    "id": s.pk,
                    "display_name": s.display_name,
                    "position": s.position,
                    "department_name": s.department.name if s.department else None,
                    "is_hod": s.is_hod,
                    "is_published": s.is_published,
                    "photo_consent": s.photo_consent,
                }
                for s in staff
            ],
        }
    )


ABOUT_FIELDS = ("tagline", "overview", "vision", "mission", "dean_name", "dean_message")


@api_view(["GET", "PATCH"])
@permission_classes([IsSuperAdmin])
def software_site_details(request):
    """The About page text and the official contact links, edited in one place."""
    profile = FacultyProfile.objects.first() or FacultyProfile()
    contact = SiteContact.get_solo()
    if request.method == "PATCH":
        SessionAuthentication().enforce_csrf(request)
        for obj, fields in ((profile, ABOUT_FIELDS), (contact, SITE_CONTACT_FIELDS)):
            changed = [f for f in fields if f in request.data]
            for field in changed:
                setattr(obj, field, str(request.data[field]).strip())
            try:
                # Blank is allowed: a page simply leaves that part out.
                obj.clean_fields(exclude=[f.name for f in obj._meta.fields if not getattr(obj, f.name) or f.name not in changed])
            except DjangoValidationError as exc:
                field, messages = next(iter(exc.message_dict.items()))
                return Response({"detail": f"{field.replace('_', ' ').capitalize()}: {messages[0]}"}, status=400)
        if isinstance(request.data.get("voting_live"), bool):
            contact.voting_live = request.data["voting_live"]
        profile.save()
        contact.save()
        record(request.user, "SITE_DETAILS_UPDATED", contact, after={"fields": sorted(request.data.keys())})
    return Response(
        {f: getattr(profile, f) for f in ABOUT_FIELDS}
        | {f: getattr(contact, f) for f in SITE_CONTACT_FIELDS}
        | {"voting_live": contact.voting_live}
    )


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def software_leadership_overview(request):
    offices = Office.objects.order_by("display_order", "name")
    leaders = Leader.objects.select_related("department").order_by("full_name")
    alumni = Alumnus.objects.select_related("department").order_by("-graduation_year", "full_name")
    office_rows = []
    for o in offices:
        current = o.tenures.filter(end_date__isnull=True).select_related("leader").first()
        office_rows.append(
            {
                "id": o.pk,
                "name": o.name,
                "slug": o.slug,
                "is_active": o.is_active,
                "current_holder": current.leader.full_name if current else None,
                "session_label": current.session_label if current else None,
                "start_date": current.start_date if current else None,
            }
        )
    return Response(
        {
            "offices": office_rows,
            "leaders": [
                {
                    "id": l.pk,
                    "full_name": l.full_name,
                    "level": l.level,
                    "department_name": l.department.name if l.department else None,
                }
                for l in leaders
            ],
            "alumni": [
                {
                    "id": a.pk,
                    "full_name": a.full_name,
                    "graduation_year": a.graduation_year,
                    "current_role": a.current_role,
                    "is_published": a.is_published,
                    "is_featured": a.is_featured,
                }
                for a in alumni
            ],
        }
    )


@api_view(["POST"])
@permission_classes([IsSuperAdmin])
def software_change_holder(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    office = get_object_or_404(Office, pk=pk)
    leader_id = request.data.get("leader_id")
    new_name = str(request.data.get("new_leader_name", "")).strip()
    session_label = str(request.data.get("session_label", "")).strip()
    start_raw = str(request.data.get("start_date", "")).strip()
    philosophy = str(request.data.get("philosophy", "")).strip()

    if not session_label or not start_raw:
        return Response({"detail": "Session label and start date are required."}, status=400)
    try:
        start_date = date.fromisoformat(start_raw)
    except ValueError:
        return Response({"detail": "Enter start date in YYYY-MM-DD format."}, status=400)

    leader = Leader.objects.filter(pk=leader_id).first() if leader_id else None
    if leader is None:
        if not new_name:
            return Response({"detail": "Select an existing leader or enter a new leader name."}, status=400)
        leader = Leader.objects.create(full_name=new_name[:200])

    try:
        tenure = leadership_services.change_tenure(
            office, leader, session_label, start_date, philosophy=philosophy, actor=request.user
        )
    except leadership_services.TenureError as exc:
        return Response({"detail": str(exc)}, status=400)

    return Response({"office": office.name, "leader": leader.full_name, "session_label": tenure.session_label})


@api_view(["POST"])
@permission_classes([IsSuperAdmin])
def software_end_tenure(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    office = get_object_or_404(Office, pk=pk)
    end_raw = str(request.data.get("end_date", "")).strip() or timezone.localdate().isoformat()
    try:
        end_date = date.fromisoformat(end_raw)
    except ValueError:
        return Response({"detail": "Enter end date in YYYY-MM-DD format."}, status=400)
    try:
        leadership_services.end_current_tenure(office, end_date, actor=request.user)
    except leadership_services.TenureError as exc:
        return Response({"detail": str(exc)}, status=400)
    return Response({"office": office.name, "vacant": True})


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def software_privacy_requests(request):
    items = RemovalRequest.objects.order_by("-created_at")
    return Response(
        {
            "statuses": [{"value": v, "label": l} for v, l in RequestStatus.choices],
            "results": [
                {
                    "id": r.pk,
                    "reference": r.reference,
                    "full_name": r.full_name,
                    "email": r.email,
                    "relationship_label": r.get_relationship_display(),
                    "details": r.details,
                    "status": r.status,
                    "status_label": r.get_status_display(),
                    "resolution_note": r.resolution_note,
                    "created_at": r.created_at,
                }
                for r in items
            ],
        }
    )


@api_view(["PATCH"])
@permission_classes([IsSuperAdmin])
def software_privacy_request_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    req = get_object_or_404(RemovalRequest, pk=pk)
    old_status = req.status
    next_status = request.data.get("status", req.status)
    if next_status not in RequestStatus.values:
        return Response({"detail": "Invalid status."}, status=400)
    req.status = next_status
    req.resolution_note = str(request.data.get("resolution_note", req.resolution_note))
    req.handled_by = request.user
    req.save()
    privacy_services.record_status_change(req, old_status, request.user)
    return Response({"id": req.pk, "status": req.status, "resolution_note": req.resolution_note})


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def software_audit_logs(request):
    logs = AuditLog.objects.select_related("actor").order_by("-created_at")[:120]
    return Response(
        {
            "results": [
                {
                    "id": log.pk,
                    "action": log.action,
                    "object_type": log.object_type,
                    "object_id": log.object_id,
                    "actor": (log.actor.email or log.actor.username) if log.actor else "System",
                    "before": log.before,
                    "after": log.after,
                    "created_at": log.created_at,
                }
                for log in logs
            ]
        }
    )
