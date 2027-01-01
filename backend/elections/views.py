from decimal import Decimal, InvalidOperation
import hashlib
import hmac
import json
import os
from urllib import error as url_error
from urllib import parse as url_parse
from urllib import request as url_request
import uuid

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Count, Prefetch, Q
from django.http import Http404
from django.views.decorators.csrf import csrf_exempt
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from accounts.access import Public
from accounts.models import StudentProfile, StudentRecord
from accounts.roster import NO_MATCH, find_record
from config.uploads import validate_uploaded_file
from faculty.models import Department

from .emails import tell_candidate
from .models import CandidateApplication, Election, ElectionConfig, ElectoralPosition, Vote
from .serializers import (
    BallotCandidateSerializer,
    CandidateApplicationSerializer,
    ElectionConfigSerializer,
    ElectionDetailSerializer,
    ElectionSummarySerializer,
)

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
ALLOWED_UPLOAD_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".webp"}


class ElectionActionThrottle(SimpleRateThrottle):
    scope = "election_action"

    def get_cache_key(self, request, view):
        ident = str(request.user.pk) if request.user and request.user.is_authenticated else self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


def _validate_upload(uploaded_file, label: str) -> str | None:
    return validate_uploaded_file(
        uploaded_file,
        label=label,
        allowed_extensions=ALLOWED_UPLOAD_EXTENSIONS,
        max_bytes=MAX_UPLOAD_BYTES,
    )


def _annotated_election_detail(slug: str, user) -> Election | None:
    candidates_qs = (
        CandidateApplication.objects.filter(screening_status="APPROVED", payment_status="PAID")
        .select_related("department")
        .annotate(vote_count=Count("votes_received"))
        .order_by("full_name")
    )
    positions_qs = (
        ElectoralPosition.objects.filter(is_active=True)
        .select_related("department")
        .prefetch_related(Prefetch("applications", queryset=candidates_qs, to_attr="approved_candidates"))
        .order_by("display_order", "title")
    )
    return (
        Election.objects.filter(slug=slug)
        .prefetch_related(Prefetch("positions", queryset=positions_qs, to_attr="active_positions"))
        .first()
    )


def _user_vote_map(user, election: Election) -> dict[int, int]:
    if not user or not user.is_authenticated:
        return {}
    return dict(
        Vote.objects.filter(voter=user, position__election=election).values_list("position_id", "candidate_id")
    )


def _paystack_request(method: str, path: str, payload: dict | None = None) -> tuple[bool, dict]:
    secret_key = getattr(settings, "PAYSTACK_SECRET_KEY", "")
    if not secret_key:
        return False, {"message": "Paystack is not configured yet."}
    data_bytes = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = url_request.Request(
        f"https://api.paystack.co{path}",
        data=data_bytes,
        method=method,
        headers={
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with url_request.urlopen(req, timeout=15) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            return bool(body.get("status")), body
    except (url_error.URLError, url_error.HTTPError, json.JSONDecodeError) as exc:
        return False, {"message": str(exc)}


def _is_full_payment(application: CandidateApplication, data: dict) -> bool:
    """True only when Paystack's record is a completed payment for this very application."""
    try:
        amount = int(data.get("amount") or 0)
    except (TypeError, ValueError):
        return False
    return (
        application.payment_method == "PAYSTACK"
        and data.get("status") == "success"
        and data.get("reference") == application.payment_reference
        and data.get("currency", "NGN") == "NGN"
        and amount >= int(application.amount_naira * 100)
    )


@api_view(["GET"])
def elections_hub(request):
    config = ElectionConfig.get_solo()
    elections = Election.objects.annotate(
        position_count=Count("positions", filter=Q(positions__is_active=True), distinct=True),
        candidate_count=Count(
            "positions__applications",
            filter=Q(
                positions__applications__screening_status="APPROVED",
                positions__applications__payment_status="PAID",
            ),
            distinct=True,
        ),
        total_votes_cast=Count("positions__votes", distinct=True),
    )
    paystack_secret = getattr(settings, "PAYSTACK_SECRET_KEY", "")
    paystack_public = getattr(settings, "PAYSTACK_PUBLIC_KEY", "")
    return Response(
        {
            "config": {
                **ElectionConfigSerializer(config).data,
                "paystack_enabled": bool(paystack_secret and paystack_public),
                "paystack_public_key": paystack_public if (paystack_secret and paystack_public) else "",
            },
            "elections": ElectionSummarySerializer(elections, many=True).data,
        }
    )


@api_view(["GET"])
def election_detail(request, slug: str):
    election = _annotated_election_detail(slug, request.user)
    if election is None:
        raise Http404("Election not found.")
    user_votes = _user_vote_map(request.user, election)
    serializer = ElectionDetailSerializer(
        election,
        context={"request": request, "user_votes": user_votes, "show_results": election.show_results},
    )
    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
@throttle_classes([ElectionActionThrottle])
def submit_application(request):
    try:
        applicant_profile = request.user.student_profile
    except StudentProfile.DoesNotExist:
        applicant_profile = None

    if applicant_profile is not None and not applicant_profile.email_verified:
        return Response(
            {"detail": "Verify your student email address before applying for electoral office."},
            status=status.HTTP_403_FORBIDDEN,
        )

    position_id = request.data.get("position")
    position = (
        ElectoralPosition.objects.select_related("election", "department")
        .filter(pk=position_id, is_active=True)
        .first()
    )
    if position is None:
        return Response({"detail": "Selected electoral position was not found."}, status=status.HTTP_404_NOT_FOUND)
    if not position.election.nominations_open:
        return Response(
            {"detail": "Nominations are currently closed for this election."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    full_name = str(request.data.get("full_name", "")).strip()
    matric_number = str(request.data.get("matric_number", "")).strip().upper()
    if applicant_profile is not None:
        if matric_number and matric_number != applicant_profile.matric_number:
            return Response(
                {"detail": "Matric number must match your registered student profile."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        matric_number = applicant_profile.matric_number
    department_slug = str(request.data.get("department", "")).strip()
    student_class = str(request.data.get("student_class", "")).strip()
    cgpa_raw = str(request.data.get("cgpa", "")).strip()
    office_status = str(request.data.get("office_status", "NONE")).strip() or "NONE"
    prior_office_details = str(request.data.get("prior_office_details", "")).strip()
    reasons_to_apply = str(request.data.get("reasons_to_apply", "")).strip()
    accepted_rules = str(request.data.get("accepted_rules", "")).lower() in {"true", "1", "yes", "on"}
    payment_method = str(request.data.get("payment_method", "BANK_TRANSFER")).strip() or "BANK_TRANSFER"
    transfer_reference = str(request.data.get("payment_reference", "")).strip()

    if not full_name or not matric_number or not student_class or not reasons_to_apply:
        return Response(
            {"detail": "Full name, matric number, class/level, and reasons to apply are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not accepted_rules:
        return Response(
            {"detail": "You must accept the electoral rules and commission screening decisions."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        cgpa = Decimal(cgpa_raw)
    except (InvalidOperation, ValueError):
        return Response({"detail": "Enter a valid numeric CGPA (for example 3.65)."}, status=status.HTTP_400_BAD_REQUEST)

    if cgpa < Decimal("0.00") or cgpa > Decimal("5.00"):
        return Response({"detail": "CGPA must be between 0.00 and 5.00."}, status=status.HTTP_400_BAD_REQUEST)

    if cgpa < position.min_cgpa:
        return Response(
            {"detail": f"Minimum CGPA for {position.title} is {position.min_cgpa}."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    allowed_office = {c[0] for c in CandidateApplication.OFFICE_STATUS}
    if office_status not in allowed_office:
        return Response({"detail": "Select a valid past/current office status."}, status=status.HTTP_400_BAD_REQUEST)
    if office_status in {"PAST", "CURRENT"} and not prior_office_details:
        return Response(
            {"detail": "Specify the past or current office you held."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    department = position.department
    if department_slug:
        dept = Department.objects.filter(slug=department_slug).first()
        if dept is None:
            return Response({"detail": "Selected department was not found."}, status=status.HTTP_400_BAD_REQUEST)
        department = dept

    photo = request.FILES.get("photo")
    supporting_document = request.FILES.get("supporting_document")
    testimonial = request.FILES.get("testimonial")
    payment_receipt = request.FILES.get("payment_receipt")

    if supporting_document is None:
        return Response(
            {"detail": "Please upload your supporting document (clearance / result slip)."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if testimonial is None:
        return Response(
            {"detail": "Please upload your signed character testimonial."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    for file_obj, label in [
        (photo, "Candidate photo"),
        (supporting_document, "Supporting document"),
        (testimonial, "Testimonial"),
        (payment_receipt, "Payment receipt"),
    ]:
        err = _validate_upload(file_obj, label)
        if err:
            return Response({"detail": err}, status=status.HTTP_400_BAD_REQUEST)

    if payment_method not in {"PAYSTACK", "BANK_TRANSFER"}:
        return Response({"detail": "Choose a valid payment method."}, status=status.HTTP_400_BAD_REQUEST)

    config = ElectionConfig.get_solo()
    if payment_method == "BANK_TRANSFER" and not config.faculty_account_number:
        return Response(
            {"detail": "The Faculty account for bank transfers has not been published yet. Do not pay anyone; check back later."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if len(transfer_reference) > 100:
        return Response({"detail": "Transfer reference is too long."}, status=status.HTTP_400_BAD_REQUEST)

    if payment_method == "BANK_TRANSFER" and payment_receipt is None and not transfer_reference:
        return Response(
            {"detail": "Upload your Faculty account bank transfer receipt or enter the transfer reference."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if payment_method == "PAYSTACK" and not (
        getattr(settings, "PAYSTACK_SECRET_KEY", "") and getattr(settings, "PAYSTACK_PUBLIC_KEY", "")
    ):
        return Response(
            {
                "detail": "Online Paystack checkout is not configured yet in environment settings. Use Faculty Bank Transfer instead."
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    account_snapshot = f"{config.faculty_bank_name} — {config.faculty_account_name} ({config.faculty_account_number})"
    generated_ref = f"BASSA-EL-{uuid.uuid4().hex[:10].upper()}"
    if payment_method == "BANK_TRANSFER" and transfer_reference:
        generated_ref = transfer_reference
    if CandidateApplication.objects.filter(payment_reference=generated_ref).exists():
        generated_ref = f"{generated_ref[:80]}-{uuid.uuid4().hex[:6].upper()}"

    application = CandidateApplication.objects.create(
        applicant=request.user,
        position=position,
        full_name=full_name,
        matric_number=matric_number,
        department=department,
        student_class=student_class,
        cgpa=cgpa,
        office_status=office_status,
        prior_office_details=prior_office_details,
        reasons_to_apply=reasons_to_apply,
        photo=photo or "",
        supporting_document=supporting_document,
        testimonial=testimonial,
        accepted_rules=True,
        payment_method=payment_method,
        payment_reference=generated_ref,
        amount_naira=position.form_fee_naira,
        payment_status="PENDING",
        payment_receipt=payment_receipt or "",
        paid_to_account=account_snapshot,
        screening_status="PENDING",
    )

    paystack_data = None
    if payment_method == "PAYSTACK":
        ok, resp = _paystack_request(
            "POST",
            "/transaction/initialize",
            {
                "email": request.user.email or "student@bassa.uat.com",
                "amount": int(position.form_fee_naira * 100),
                "reference": application.payment_reference,
                "metadata": {
                    "application_id": application.id,
                    "matric_number": application.matric_number,
                    "position": position.title,
                },
            },
        )
        if not ok:
            application.delete()
            return Response(
                {"detail": f"Paystack payment initialization failed: {resp.get('message', 'try Bank Transfer')}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        paystack_data = resp.get("data")

    return Response(
        {
            "application": CandidateApplicationSerializer(application, context={"request": request}).data,
            "paystack": paystack_data,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def verify_paystack(request):
    reference = str(request.data.get("reference", "")).strip()
    if not reference:
        return Response({"detail": "Payment reference is required."}, status=status.HTTP_400_BAD_REQUEST)

    application = CandidateApplication.objects.filter(
        payment_reference=reference, applicant=request.user, payment_method="PAYSTACK"
    ).first()
    if application is None:
        return Response({"detail": "Application payment reference not found."}, status=status.HTTP_404_NOT_FOUND)

    ok, resp = _paystack_request("GET", f"/transaction/verify/{url_parse.quote(reference, safe='')}")
    if not ok or not _is_full_payment(application, resp.get("data") or {}):
        return Response(
            {"detail": "Paystack could not confirm a successful payment for this reference yet."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    before = {"payment_status": application.payment_status, "screening_status": application.screening_status}
    application.payment_status = "PAID"
    application.save(update_fields=["payment_status"])
    tell_candidate(application, before)
    return Response(CandidateApplicationSerializer(application, context={"request": request}).data)


@csrf_exempt
@api_view(["POST"])
@permission_classes([Public])
def paystack_webhook(request):
    """HMAC-SHA512 verified Paystack webhook confirming nomination form payments."""
    secret_key = getattr(settings, "PAYSTACK_SECRET_KEY", "")
    signature = request.headers.get("X-Paystack-Signature", "")
    if not secret_key or not signature:
        return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_403_FORBIDDEN)

    computed = hmac.new(secret_key.encode("utf-8"), request.body, hashlib.sha512).hexdigest()
    if not hmac.compare_digest(computed, signature):
        return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_403_FORBIDDEN)

    try:
        payload = json.loads(request.body.decode("utf-8") or "{}")
    except json.JSONDecodeError:
        return Response({"detail": "Invalid JSON payload."}, status=status.HTTP_400_BAD_REQUEST)

    if payload.get("event") == "charge.success":
        data = payload.get("data") or {}
        reference = str(data.get("reference", "")).strip()
        if reference:
            application = CandidateApplication.objects.filter(payment_reference=reference).first()
            if application and application.payment_status != "PAID" and _is_full_payment(application, data):
                before = {"payment_status": application.payment_status, "screening_status": application.screening_status}
                application.payment_status = "PAID"
                application.save(update_fields=["payment_status"])
                tell_candidate(application, before)

    return Response({"received": True})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_applications(request):
    apps = CandidateApplication.objects.filter(applicant=request.user).select_related(
        "position", "position__election", "department"
    )
    return Response(CandidateApplicationSerializer(apps, many=True, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@throttle_classes([ElectionActionThrottle])
@transaction.atomic
def cast_vote(request, position_id: int):
    position = ElectoralPosition.objects.select_related("election", "department").filter(
        pk=position_id, is_active=True
    ).first()
    if position is None:
        return Response({"detail": "Electoral position was not found."}, status=status.HTTP_404_NOT_FOUND)

    if not position.election.voting_open:
        return Response(
            {"detail": "Voting is not currently open for this election."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Only accounts with a matric profile vote: admins, alumni and other accounts have no ballot.
    try:
        student_profile = request.user.student_profile
    except StudentProfile.DoesNotExist:
        student_profile = None
    if student_profile is None:
        return Response(
            {"detail": "Only registered student accounts can vote. Sign in with your matric number."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if not student_profile.email_verified:
        return Response(
            {"detail": "Please verify your email address before casting a vote."},
            status=status.HTTP_403_FORBIDDEN,
        )

    listed = find_record(student_profile.matric_number, request.user.get_full_name(), request.user.email)
    if listed is None:
        detail = (
            NO_MATCH
            if StudentRecord.objects.exists()
            else "Voting cannot start until the Electoral Commission uploads the official student list."
        )
        return Response({"detail": detail}, status=status.HTTP_403_FORBIDDEN)

    if position.election.election_type == "DEPARTMENTAL" and position.department_id is not None:
        # A student with no department on file cannot vote in a departmental race.
        # The list wins over the profile, because students can edit their own profile.
        if (listed.department_id or student_profile.department_id) != position.department_id:
            return Response(
                {
                    "detail": f"Only students in {position.department.name} can vote in this departmental race."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

    candidate_id = request.data.get("candidate_id")
    candidate = CandidateApplication.objects.filter(
        pk=candidate_id,
        position=position,
        screening_status="APPROVED",
        payment_status="PAID",
    ).first()
    if candidate is None:
        return Response(
            {"detail": "Selected candidate is not approved for this position."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        Vote.objects.create(voter=request.user, position=position, candidate=candidate)
    except IntegrityError:
        return Response(
            {"detail": "You have already voted for this position. Votes can only be cast once."},
            status=status.HTTP_409_CONFLICT,
        )

    approved = (
        CandidateApplication.objects.filter(position=position, screening_status="APPROVED", payment_status="PAID")
        .select_related("department")
        .annotate(vote_count=Count("votes_received"))
        .order_by("full_name")
    )
    total_votes = sum(c.vote_count for c in approved)
    return Response(
        {
            "position_id": position.id,
            "voted_candidate_id": candidate.id,
            "total_votes": total_votes,
            "candidates": BallotCandidateSerializer(
                approved,
                many=True,
                context={"request": request, "show_results": position.election.show_results},
            ).data,
        },
        status=status.HTTP_201_CREATED,
    )
