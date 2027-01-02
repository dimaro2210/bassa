"""
Sign-up: prove the email, then choose a password, then say whether you are BASSA.

No account exists until the last step. Whether an address already has an account
is told only to someone who has typed the code sent to it.
"""
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model, login
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response

from faculty.models import Department
from mailer.service import notify, send

from .access import Public, SignedIn
from .membership import ClaimError, claim, membership_of
from .notices import tell_super_admins
from .handles import handle_problem, tidy_handle
from .models import EmailCode, UserProfile
from .roles import STUDENT
from .views import OTP_MAX_ATTEMPTS, OTP_TTL_MINUTES, LoginRateThrottle, _hash_otp, logger, me_payload

MAX_CODES_AN_HOUR = 5
WAIT_BETWEEN_CODES = timedelta(seconds=60)
SESSION_KEY = "signup_email"
TIME_TO_FINISH = 30 * 60


class SignUpThrottle(LoginRateThrottle):
    """Looser than sign-in, since a whole campus can share one address. Codes have their own limits."""

    scope = "signup"


class UsernameThrottle(LoginRateThrottle):
    """Asked while typing."""

    scope = "suggestions"


BAD_CODE = "That code is wrong or has expired. Check it, or ask for another."


def _clean_email(request) -> str | None:
    email = str(request.data.get("email", "")).strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return None
    return email if len(email) <= 150 else None


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([SignUpThrottle])
def start(request):
    """Email a code. The answer is the same whether or not the address has an account."""
    SessionAuthentication().enforce_csrf(request)
    email = _clean_email(request)
    if email is None:
        return Response({"detail": "Enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)
    now = timezone.now()
    EmailCode.objects.filter(created_at__lt=now - timedelta(days=1)).delete()
    recent = EmailCode.objects.filter(email=email, created_at__gte=now - timedelta(hours=1)).order_by("-created_at")
    sent = list(recent.values_list("created_at", flat=True))
    if sent and now - sent[0] < WAIT_BETWEEN_CODES:
        return Response({"detail": "Wait a minute before asking for another code."}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    if len(sent) >= MAX_CODES_AN_HOUR:
        return Response({"detail": "Too many codes asked for. Wait an hour and try again."}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    code = f"{secrets.randbelow(900000) + 100000}"
    EmailCode.objects.filter(email=email, used_at__isnull=True).update(used_at=now)
    row = EmailCode.objects.create(
        email=email, code_hash=_hash_otp(code), expires_at=now + timedelta(minutes=OTP_TTL_MINUTES)
    )
    try:
        send("verify_email", email, name="there", code=code, minutes=OTP_TTL_MINUTES)
    except Exception:
        logger.exception("Could not send a sign-up code")
        row.delete()
        return Response(
            {"detail": "We cannot send emails right now. The problem is on our side, not your address. Please try again later."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response({"detail": f"We sent a 6-digit code to {email}."})


def _right_code(email: str, code: str) -> bool:
    now = timezone.now()
    row = EmailCode.objects.filter(email=email, used_at__isnull=True, expires_at__gte=now).order_by("-created_at").first()
    if row is None:
        return False
    # Claim one attempt in the database first, so parallel guesses share the limit.
    live = EmailCode.objects.filter(pk=row.pk, used_at__isnull=True)
    if not live.filter(attempts__lt=OTP_MAX_ATTEMPTS).update(attempts=F("attempts") + 1):
        return False
    return secrets.compare_digest(row.code_hash, _hash_otp(code)) and bool(live.update(used_at=now))


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([SignUpThrottle])
def verify(request):
    SessionAuthentication().enforce_csrf(request)
    email = _clean_email(request)
    code = str(request.data.get("code", "")).strip()
    if email is None or not re.fullmatch(r"\d{6}", code) or not _right_code(email, code):
        return Response({"detail": BAD_CODE}, status=status.HTTP_400_BAD_REQUEST)
    if get_user_model().objects.filter(email__iexact=email).exists():
        return Response({"account_exists": True})
    request.session[SESSION_KEY] = {"email": email, "until": timezone.now().timestamp() + TIME_TO_FINISH}
    return Response({"account_exists": False})


def _password_problem(password: str, user) -> str | None:
    if not (re.search(r"[A-Za-z]", password) and re.search(r"\d", password)):
        return "Use at least one letter and one number in your password."
    try:
        validate_password(password, user=user)
    except ValidationError as error:
        return " ".join(error.messages)
    return None


def _claim_from(request, user) -> None:
    slug = str(request.data.get("department", "")).strip()
    department = None
    if slug != "other":
        department = Department.objects.filter(slug=slug).first()
        if department is None:
            raise ClaimError("Choose your department.")
    claim(user, matric=request.data.get("matric_number"), department=department, level=str(request.data.get("level", "")))


def _proved_email(request) -> str | None:
    proof = request.session.get(SESSION_KEY) or {}
    return proof["email"] if proof.get("until", 0) >= timezone.now().timestamp() else None


class SignedInOrSigningUp(SignedIn):
    """Members, and people part way through sign-up who have confirmed an email."""

    def has_permission(self, request, view):
        return super().has_permission(request, view) or _proved_email(request) is not None


@api_view(["GET"])
@permission_classes([SignedInOrSigningUp])
@throttle_classes([UsernameThrottle])
def username(request):
    """Whether a username is free."""
    wanted = tidy_handle(request.query_params.get("u"))
    user = request.user if request.user.is_authenticated else None
    return Response({"username": wanted, "problem": handle_problem(wanted, user)})


@api_view(["POST"])
@permission_classes([Public])
@throttle_classes([SignUpThrottle])
def finish(request):
    """Make the account, as a BASSA member waiting for a check or as a guest."""
    SessionAuthentication().enforce_csrf(request)
    email = _proved_email(request)
    if email is None:
        return Response(
            {"detail": "Your email needs confirming again. Start from the first step.", "step": ["email"]},
            status=status.HTTP_400_BAD_REQUEST,
        )
    name = " ".join(str(request.data.get("full_name", "")).split())[:120]
    password = str(request.data.get("password", ""))
    member = request.data.get("is_member")
    if len(name.split()) < 2:
        return Response({"detail": "Enter your first name and surname.", "step": ["password"]}, status=status.HTTP_400_BAD_REQUEST)
    handle = tidy_handle(request.data.get("username"))
    if problem := handle_problem(handle):
        return Response({"detail": problem, "step": ["password"]}, status=status.HTTP_400_BAD_REQUEST)
    if request.data.get("accept_terms") is not True:
        return Response({"detail": "Agree to the terms to continue.", "step": ["password"]}, status=status.HTTP_400_BAD_REQUEST)
    first, last = name.split(None, 1)
    User = get_user_model()
    problem = _password_problem(password, User(email=email, first_name=first, last_name=last))
    if problem:
        return Response({"detail": problem, "step": ["password"]}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(member, bool):
        return Response({"detail": "Say whether you are a BASSA member."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        with transaction.atomic():
            user = User.objects.create_user(
                # Never made from the matric number or email, because usernames can be seen by admins.
                username=f"member-{secrets.token_hex(6)}", email=email, password=password, first_name=first, last_name=last,
            )
            UserProfile.objects.create(user=user, handle=handle)
            if member:
                user.groups.add(Group.objects.get_or_create(name=STUDENT)[0])
                _claim_from(request, user)
            else:
                membership_of(user)
    except ClaimError as error:
        return Response({"detail": str(error), "step": ["membership"]}, status=status.HTTP_400_BAD_REQUEST)
    except IntegrityError:
        # Someone took the username, or the email, while this was being filled in.
        taken = handle_problem(handle)
        return Response(
            {"detail": taken or "An account with this email already exists. Log in instead.", "step": ["password"]},
            status=status.HTTP_409_CONFLICT,
        )
    request.session.pop(SESSION_KEY, None)
    tell_super_admins("NEW_ACCOUNT", f"{name} joined as {'a BASSA member' if member else 'Non-BASSA'}", "/super/students")
    login(request, user)
    site = settings.SITE_URL
    notify(
        "welcome", email, name=first,
        steps=[
            {"title": "Say hello", "text": "Share your first post in Public Information.", "url": f"{site}/publications"},
            {"title": "Your profile", "text": "Add your photo and a few words about yourself.", "url": f"{site}/settings/profile"},
            {"title": "Find help", "text": "Guides for registration, fees and results.", "url": f"{site}/tutorials"},
        ],
    )
    return Response(me_payload(user, request), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([SignedIn])
@throttle_classes([SignUpThrottle])
def ask_membership(request):
    """A guest, or someone refused before, asks to be recognised as a BASSA member."""
    user = request.user
    try:
        with transaction.atomic():
            user.groups.add(Group.objects.get_or_create(name=STUDENT)[0])
            _claim_from(request, user)
    except ClaimError as error:
        return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
    return Response(me_payload(get_user_model().objects.get(pk=user.pk), request))
