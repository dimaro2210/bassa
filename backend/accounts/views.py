"""
Session login and student registration for the React frontend (blueprint A1 + Voting).

* GET  /api/auth/me/                who is signed in; also sets the CSRF cookie
* POST /api/auth/login/             matric number or email + password; 5 attempts/min per IP
* POST /api/auth/register-student/  create a student account with matric number
* POST /api/auth/logout/

Errors never say whether an email or matric number exists on login.
"""
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from faculty.models import Department

from .models import StudentProfile
from .roles import STUDENT, roles_for

GENERIC_ERROR = "Matric number / email or password is incorrect."


class LoginRateThrottle(SimpleRateThrottle):
    """Counts every login attempt per IP address, signed in or not."""

    scope = "login"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


def me_payload(user) -> dict:
    if not user.is_authenticated:
        return {"authenticated": False}
    payload: dict = {
        "authenticated": True,
        "name": user.get_full_name() or user.get_username(),
        "email": user.email,
        "roles": roles_for(user),
        "can_open_admin": user.is_staff,
    }
    try:
        profile = user.student_profile
    except StudentProfile.DoesNotExist:
        profile = None
    if profile is not None:
        payload["student"] = {
            "matric_number": profile.matric_number,
            "department": profile.department.slug if profile.department else None,
            "department_name": profile.department.name if profile.department else None,
            "level": profile.level,
        }
    return payload


@ensure_csrf_cookie
@api_view(["GET"])
def me(request):
    return Response(me_payload(request.user))


@api_view(["POST"])
@throttle_classes([LoginRateThrottle])
def login_view(request):
    # DRF skips CSRF for anonymous users, but a login form must be protected
    # against login CSRF, so check it explicitly.
    SessionAuthentication().enforce_csrf(request)

    identifier = str(
        request.data.get("identifier")
        or request.data.get("matric_number")
        or request.data.get("email")
        or ""
    ).strip()
    password = str(request.data.get("password", ""))
    if not identifier or not password:
        return Response(
            {"detail": "Enter your matric number or email and password."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    User = get_user_model()
    account = None
    if "@" in identifier:
        account = User.objects.filter(email__iexact=identifier, is_active=True).first()
    else:
        profile = (
            StudentProfile.objects.select_related("user")
            .filter(matric_number__iexact=identifier.upper(), user__is_active=True)
            .first()
        )
        if profile is not None:
            account = profile.user

    if account is None:
        # Hash anyway so a missing account takes as long as a wrong password.
        User().set_password(password)
        return Response({"detail": GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)

    user = authenticate(request, username=account.get_username(), password=password)
    if user is None:
        return Response({"detail": GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)

    login(request, user)
    return Response(me_payload(user))


@api_view(["POST"])
@throttle_classes([LoginRateThrottle])
def register_student_view(request):
    SessionAuthentication().enforce_csrf(request)

    full_name = str(request.data.get("full_name", "")).strip()
    matric_number = str(request.data.get("matric_number", "")).strip().upper()
    email = str(request.data.get("email", "")).strip().lower()
    department_slug = str(request.data.get("department", "")).strip()
    level = str(request.data.get("level", "100L")).strip() or "100L"
    password = str(request.data.get("password", ""))

    if not full_name or not matric_number or not email or not password:
        return Response(
            {"detail": "Full name, matric number, email, and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if len(matric_number) < 5:
        return Response({"detail": "Enter a valid matriculation number."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_email(email)
    except DjangoValidationError:
        return Response({"detail": "Enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)

    allowed_levels = {choice[0] for choice in StudentProfile.LEVEL_CHOICES}
    if level not in allowed_levels:
        return Response({"detail": "Choose a valid academic level."}, status=status.HTTP_400_BAD_REQUEST)

    department = None
    if department_slug:
        department = Department.objects.filter(slug=department_slug).first()
        if department is None:
            return Response({"detail": "Selected department was not found."}, status=status.HTTP_400_BAD_REQUEST)

    User = get_user_model()
    if User.objects.filter(email__iexact=email).exists():
        return Response({"detail": "An account with this email already exists."}, status=status.HTTP_400_BAD_REQUEST)
    if StudentProfile.objects.filter(matric_number__iexact=matric_number).exists():
        return Response(
            {"detail": "An account with this matric number already exists."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        validate_password(password)
    except DjangoValidationError as exc:
        return Response({"detail": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

    name_parts = full_name.split(None, 1)
    first_name = name_parts[0]
    last_name = name_parts[1] if len(name_parts) > 1 else ""
    base_username = matric_number.lower().replace("/", "-")[:140]
    username = base_username
    suffix = 1
    while User.objects.filter(username=username).exists():
        username = f"{base_username}-{suffix}"
        suffix += 1

    with transaction.atomic():
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )
        student_group, _ = Group.objects.get_or_create(name=STUDENT)
        user.groups.add(student_group)
        StudentProfile.objects.create(
            user=user,
            matric_number=matric_number,
            department=department,
            level=level,
        )

    login(request, user)
    return Response(me_payload(user), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    logout(request)
    return Response(status=status.HTTP_204_NO_CONTENT)
