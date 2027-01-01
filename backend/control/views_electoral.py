"""Electoral Admin Control Center endpoints (Elections, Positions, Candidate Screening, Tallies)."""
from decimal import Decimal, InvalidOperation

from django.db.models import Count, Max, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from accounts import roster
from accounts.models import StudentRecord
from audit.models import record
from elections.models import CandidateApplication, Election, ElectionConfig, ElectoralPosition, current_session
from elections.emails import tell_candidate
from faculty.models import Department

from .permissions import require_branch

IsElectoralAdmin = require_branch("electoral")


MAX_STUDENT_LIST_BYTES = 5 * 1024 * 1024


@api_view(["GET", "POST"])
@permission_classes([IsElectoralAdmin])
@parser_classes([MultiPartParser, FormParser])
def electoral_student_list(request):
    """Size of the official student list (GET), or upload a CSV of it (POST)."""
    if request.method == "POST":
        SessionAuthentication().enforce_csrf(request)
        upload = request.FILES.get("file")
        mode = request.data.get("mode", "add")
        if upload is None:
            return Response({"detail": "Choose a CSV file to upload."}, status=400)
        if mode not in {"add", "replace"}:
            return Response({"detail": "Choose whether to add to the list or replace it."}, status=400)
        if upload.size > MAX_STUDENT_LIST_BYTES:
            return Response({"detail": "The file must be 5 MB or smaller."}, status=400)
        try:
            records = roster.parse_csv(upload.read())
        except roster.RosterError as exc:
            return Response({"detail": str(exc), "errors": exc.errors}, status=400)
        before = StudentRecord.objects.count()
        roster.save_records(records, replace=mode == "replace")
        # Counts only: the audit log never holds student details.
        record(
            request.user,
            "STUDENT_LIST_UPLOADED",
            ElectionConfig.get_solo(),
            before={"total": before},
            after={"mode": mode, "rows": len(records), "total": StudentRecord.objects.count()},
        )

    totals = StudentRecord.objects.aggregate(
        total=Count("id"), without_email=Count("id", filter=Q(email="")), updated_at=Max("updated_at")
    )
    return Response(totals)


@api_view(["GET"])
@permission_classes([IsElectoralAdmin])
def electoral_overview(request):
    config = ElectionConfig.get_solo()
    elections = Election.objects.prefetch_related("positions__department").order_by("display_order", "-created_at")
    applications = (
        CandidateApplication.objects.select_related("position__election", "department")
        .annotate(vote_count=Count("votes_received"))
        .order_by("-created_at")
    )
    departments = list(Department.objects.values("id", "name", "slug"))

    return Response(
        {
            "config": {
                "faculty_bank_name": config.faculty_bank_name,
                "faculty_account_name": config.faculty_account_name,
                "faculty_account_number": config.faculty_account_number,
                "electoral_rules": config.electoral_rules,
                "updated_at": config.updated_at,
            },
            "departments": departments,
            "elections": [
                {
                    "id": e.pk,
                    "title": e.title,
                    "slug": e.slug,
                    "election_type": e.election_type,
                    "election_type_label": e.get_election_type_display(),
                    "session_label": e.session_label,
                    "description": e.description,
                    "nominations_open": e.nominations_open,
                    "voting_open": e.voting_open,
                    "show_results": e.show_results,
                    "publish_announcement": e.publish_announcement,
                    "positions": [
                        {
                            "id": p.pk,
                            "title": p.title,
                            "department_id": p.department_id,
                            "department_name": p.department.name if p.department else None,
                            "level_requirement": p.level_requirement,
                            "min_cgpa": str(p.min_cgpa),
                            "form_fee_naira": str(p.form_fee_naira),
                            "is_active": p.is_active,
                        }
                        for p in e.positions.all()
                    ],
                }
                for e in elections
            ],
            "applications": [
                {
                    "id": a.pk,
                    "full_name": a.full_name,
                    "matric_number": a.matric_number,
                    "position_id": a.position_id,
                    "position_title": a.position.title,
                    "election_title": a.position.election.title,
                    "department_name": a.department.name if a.department else None,
                    "student_class": a.student_class,
                    "cgpa": str(a.cgpa),
                    "office_status_label": a.get_office_status_display(),
                    "prior_office_details": a.prior_office_details,
                    "reasons_to_apply": a.reasons_to_apply,
                    "payment_method_label": a.get_payment_method_display(),
                    "payment_reference": a.payment_reference,
                    "amount_naira": str(a.amount_naira),
                    "payment_status": a.payment_status,
                    "screening_status": a.screening_status,
                    "screening_notes": a.screening_notes,
                    "vote_count": a.vote_count,
                    "created_at": a.created_at,
                }
                for a in applications
            ],
        }
    )


@api_view(["PATCH"])
@permission_classes([IsElectoralAdmin])
def electoral_config(request):
    SessionAuthentication().enforce_csrf(request)
    config = ElectionConfig.get_solo()
    for field in ("faculty_bank_name", "faculty_account_name", "faculty_account_number", "electoral_rules"):
        if field in request.data:
            setattr(config, field, str(request.data[field]).strip())
    config.save()
    record(request.user, "ELECTION_CONFIG_UPDATED", config)
    return Response(
        {
            "faculty_bank_name": config.faculty_bank_name,
            "faculty_account_name": config.faculty_account_name,
            "faculty_account_number": config.faculty_account_number,
            "electoral_rules": config.electoral_rules,
        }
    )


@api_view(["POST"])
@permission_classes([IsElectoralAdmin])
def electoral_create_election(request):
    SessionAuthentication().enforce_csrf(request)
    title = str(request.data.get("title", "")).strip()
    election_type = str(request.data.get("election_type", "FACULTY")).strip()
    session_label = str(request.data.get("session_label") or current_session()).strip()
    description = str(request.data.get("description", "")).strip()
    if not title or not description:
        return Response({"detail": "Election title and description are required."}, status=400)
    election = Election.objects.create(
        title=title[:200],
        election_type=election_type,
        session_label=session_label[:40],
        description=description,
        nominations_open=bool(request.data.get("nominations_open", True)),
        voting_open=bool(request.data.get("voting_open", False)),
        show_results=bool(request.data.get("show_results", False)),
        publish_announcement=bool(request.data.get("publish_announcement", False)),
    )
    record(request.user, "ELECTION_CREATED", election, after={"title": election.title})
    return Response({"id": election.pk, "title": election.title}, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsElectoralAdmin])
def electoral_election_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    election = get_object_or_404(Election, pk=pk)
    if request.method == "DELETE":
        record(request.user, "ELECTION_DELETED", election, before={"title": election.title})
        election.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    for bool_field in ("nominations_open", "voting_open", "show_results", "publish_announcement"):
        if bool_field in request.data:
            setattr(election, bool_field, bool(request.data[bool_field]))
    if "title" in request.data and str(request.data["title"]).strip():
        election.title = str(request.data["title"]).strip()[:200]
    if "description" in request.data and str(request.data["description"]).strip():
        election.description = str(request.data["description"]).strip()
    election.save()
    record(
        request.user,
        "ELECTION_UPDATED",
        election,
        after={
            "nominations_open": election.nominations_open,
            "voting_open": election.voting_open,
            "show_results": election.show_results,
        },
    )
    return Response(
        {
            "id": election.pk,
            "nominations_open": election.nominations_open,
            "voting_open": election.voting_open,
            "show_results": election.show_results,
            "publish_announcement": election.publish_announcement,
        }
    )


@api_view(["POST"])
@permission_classes([IsElectoralAdmin])
def electoral_create_position(request):
    SessionAuthentication().enforce_csrf(request)
    election = get_object_or_404(Election, pk=request.data.get("election_id"))
    title = str(request.data.get("title", "")).strip()
    if not title:
        return Response({"detail": "Position title is required."}, status=400)
    try:
        min_cgpa = Decimal(str(request.data.get("min_cgpa", "3.00")))
        form_fee = Decimal(str(request.data.get("form_fee_naira", "5000.00")))
    except (InvalidOperation, ValueError):
        return Response({"detail": "Enter valid numeric values for CGPA and form fee."}, status=400)

    dept_id = request.data.get("department_id") or None
    pos = ElectoralPosition.objects.create(
        election=election,
        department_id=dept_id,
        title=title[:200],
        level_requirement=str(request.data.get("level_requirement", "200L - 400L")).strip()[:100],
        min_cgpa=min_cgpa,
        form_fee_naira=form_fee,
        is_active=True,
    )
    return Response({"id": pos.pk, "title": pos.title}, status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
@permission_classes([IsElectoralAdmin])
def electoral_application_detail(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    app = get_object_or_404(CandidateApplication, pk=pk)
    before = {"payment_status": app.payment_status, "screening_status": app.screening_status}

    if "payment_status" in request.data and request.data["payment_status"] in {"PENDING", "PAID", "FAILED"}:
        app.payment_status = request.data["payment_status"]
    if "screening_status" in request.data and request.data["screening_status"] in {"PENDING", "APPROVED", "REJECTED"}:
        app.screening_status = request.data["screening_status"]
        if app.screening_status in {"APPROVED", "REJECTED"}:
            app.screened_at = timezone.now()
    if "screening_notes" in request.data:
        app.screening_notes = str(request.data["screening_notes"])
    app.save()
    record(
        request.user,
        "CANDIDATE_SCREENED",
        app,
        before=before,
        after={"payment_status": app.payment_status, "screening_status": app.screening_status},
    )
    tell_candidate(app, before)
    return Response(
        {
            "id": app.pk,
            "payment_status": app.payment_status,
            "screening_status": app.screening_status,
            "screening_notes": app.screening_notes,
        }
    )
