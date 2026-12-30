"""
Session login and student registration for the React frontend (blueprint A1 + Voting).

* GET  /api/auth/me/                who is signed in; also sets the CSRF cookie
* POST /api/auth/login/             matric number or email + password; 5 attempts/min per IP
* POST /api/auth/register-student/  create a student account with matric number
* POST /api/auth/logout/

Errors never say whether an email or matric number exists on login.
"""
from django.contrib.auth import authenticate, get_user_model, login, logout, update_session_auth_hash
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from audit.models import record
from blog.models import BlogPost
from config.uploads import validate_uploaded_file
from elections.models import CandidateApplication, Vote
from faculty.models import Department
from feedback.models import FeedbackSubmission
from showcase.models import CreativeProfile, StudentProject

from .models import AdminAccountMeta, StudentProfile, UserProfile
from .roles import STUDENT, admin_branches_for, roles_for

GENERIC_ERROR = "Matric number / email or password is incorrect."


class LoginRateThrottle(SimpleRateThrottle):
    """Counts every login attempt per IP address, signed in or not."""

    scope = "login"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


def me_payload(user, request=None) -> dict:
    if not user.is_authenticated:
        return {"authenticated": False}
    branches = admin_branches_for(user)
    try:
        meta = user.admin_meta
    except AdminAccountMeta.DoesNotExist:
        meta = None
    try:
        uprofile = user.profile
    except UserProfile.DoesNotExist:
        uprofile = None

    avatar_url = None
    if uprofile and uprofile.avatar:
        avatar_url = request.build_absolute_uri(uprofile.avatar.url) if request else uprofile.avatar.url
    cover_url = None
    if uprofile and uprofile.cover_image:
        cover_url = request.build_absolute_uri(uprofile.cover_image.url) if request else uprofile.cover_image.url

    payload: dict = {
        "authenticated": True,
        "id": user.pk,
        "username": user.get_username(),
        "name": user.get_full_name() or user.get_username(),
        "email": user.email,
        "roles": roles_for(user),
        "is_superuser": user.is_superuser,
        "can_open_admin": user.is_staff,
        "can_open_control": bool(branches),
        "admin_branches": branches,
        "must_change_password": bool(meta.must_change_password) if meta else False,
        "branch_title": meta.branch_title if meta else "",
        "avatar_url": avatar_url,
        "cover_url": cover_url,
        "bio": uprofile.bio if uprofile else "",
        "phone": uprofile.phone if uprofile else "",
        "whatsapp": uprofile.whatsapp if uprofile else "",
        "date_joined": user.date_joined.isoformat() if user.date_joined else None,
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
    return Response(me_payload(request.user, request))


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
        else:
            account = User.objects.filter(username__iexact=identifier, is_active=True).first()

    if account is None:
        # Hash anyway so a missing account takes as long as a wrong password.
        User().set_password(password)
        return Response({"detail": GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)

    user = authenticate(request, username=account.get_username(), password=password)
    if user is None:
        return Response({"detail": GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)

    login(request, user)
    return Response(me_payload(user, request))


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
    return Response(me_payload(user, request), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def complete_setup_view(request):
    """Allow an admin created with a temporary password to set their own permanent login & password."""
    SessionAuthentication().enforce_csrf(request)
    user = request.user
    new_password = str(request.data.get("new_password", ""))
    new_username = str(request.data.get("username", "")).strip()
    full_name = str(request.data.get("full_name", "")).strip()

    if not new_password:
        return Response({"detail": "Enter your new permanent password."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        return Response({"detail": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

    User = get_user_model()
    if new_username and new_username != user.username:
        if len(new_username) < 3 or " " in new_username:
            return Response(
                {"detail": "Username must be at least 3 characters with no spaces."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if User.objects.filter(username__iexact=new_username).exclude(pk=user.pk).exists():
            return Response({"detail": "That username is already taken."}, status=status.HTTP_400_BAD_REQUEST)
        user.username = new_username

    if full_name:
        parts = full_name.split(None, 1)
        user.first_name = parts[0]
        user.last_name = parts[1] if len(parts) > 1 else ""

    user.set_password(new_password)
    user.save()

    meta, _ = AdminAccountMeta.objects.get_or_create(user=user)
    meta.must_change_password = False
    meta.save(update_fields=["must_change_password", "updated_at"])

    update_session_auth_hash(request, user)
    record(user, "ADMIN_SETUP_COMPLETED", user, after={"username": user.username})
    return Response(me_payload(user, request))


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def profile_view(request):
    """Fetch profile activity summary (GET) or update profile fields & avatar (PATCH)."""
    user = request.user

    if request.method == "GET":
        votes_count = Vote.objects.filter(voter=user).count()
        applications = list(
            CandidateApplication.objects.filter(applicant=user)
            .select_related("position__election")
            .order_by("-created_at")[:10]
        )
        projects = list(StudentProject.objects.filter(submitted_by=user).order_by("-created_at")[:10])
        creatives = list(CreativeProfile.objects.filter(submitted_by=user).order_by("-created_at")[:10])
        voice_posts = list(
            FeedbackSubmission.objects.filter(submitter=user)
            .select_related("blog_post")
            .order_by("-created_at")[:30]
        )
        blog_posts = list(
            BlogPost.objects.filter(author=user)
            .select_related("category")
            .order_by("-created_at")[:30]
        )
        return Response(
            {
                "profile": me_payload(user, request),
                "summary": {
                    "votes_cast": votes_count,
                    "applications_count": CandidateApplication.objects.filter(applicant=user).count(),
                    "projects_count": StudentProject.objects.filter(submitted_by=user).count(),
                    "creatives_count": CreativeProfile.objects.filter(submitted_by=user).count(),
                    "voice_count": FeedbackSubmission.objects.filter(submitter=user).count(),
                    "blog_posts_count": BlogPost.objects.filter(author=user).count(),
                },
                "voice_posts": [
                    {
                        "id": v.pk,
                        "tracking_id": v.tracking_id,
                        "category": v.category,
                        "category_label": v.get_category_display(),
                        "message": v.message,
                        "image_url": request.build_absolute_uri(v.image.url) if v.image else None,
                        "status": v.status,
                        "status_label": v.get_status_display(),
                        "public_response": v.public_response,
                        "shared_to_blog": v.share_to_blog,
                        "blog_slug": v.blog_post.slug if v.blog_post else None,
                        "created_at": v.created_at,
                    }
                    for v in voice_posts
                ],
                "blog_posts": [
                    {
                        "id": b.pk,
                        "title": b.title,
                        "slug": b.slug,
                        "excerpt": b.excerpt,
                        "category_name": b.category.name,
                        "cover_url": request.build_absolute_uri(b.cover_image.url) if b.cover_image else None,
                        "status": b.status,
                        "status_label": b.get_status_display(),
                        "published_at": b.published_at,
                        "created_at": b.created_at,
                    }
                    for b in blog_posts
                ],
                "applications": [
                    {
                        "id": a.pk,
                        "position_title": a.position.title,
                        "election_title": a.position.election.title,
                        "payment_status": a.payment_status,
                        "screening_status": a.screening_status,
                        "created_at": a.created_at,
                    }
                    for a in applications
                ],
                "projects": [
                    {
                        "id": p.pk,
                        "title": p.title,
                        "category_label": p.get_category_display(),
                        "status": p.status,
                        "status_label": p.get_status_display(),
                        "created_at": p.created_at,
                    }
                    for p in projects
                ],
                "creatives": [
                    {
                        "id": c.pk,
                        "brand_name": c.brand_name or c.full_name,
                        "craft_label": c.get_craft_display(),
                        "status": c.status,
                        "status_label": c.get_status_display(),
                        "created_at": c.created_at,
                    }
                    for c in creatives
                ],
            }
        )

    SessionAuthentication().enforce_csrf(request)
    data = request.data
    full_name = str(data.get("full_name", "")).strip()
    if full_name:
        parts = full_name.split(None, 1)
        user.first_name = parts[0][:150]
        user.last_name = parts[1][:150] if len(parts) > 1 else ""
        user.save(update_fields=["first_name", "last_name"])

    uprofile, _ = UserProfile.objects.get_or_create(user=user)
    if "bio" in data:
        uprofile.bio = str(data.get("bio", "")).strip()[:500]
    if "phone" in data:
        uprofile.phone = str(data.get("phone", "")).strip()[:30]
    if "whatsapp" in data:
        uprofile.whatsapp = str(data.get("whatsapp", "")).strip()[:30]
    if "avatar" in request.FILES:
        avatar_file = request.FILES["avatar"]
        err = validate_uploaded_file(
            avatar_file,
            label="Profile photo",
            allowed_extensions={".jpg", ".jpeg", ".png", ".webp", ".gif"},
            max_bytes=5 * 1024 * 1024,
        )
        if err:
            return Response({"detail": err}, status=400)
        uprofile.avatar = avatar_file
    elif data.get("remove_avatar") in (True, "true", "1"):
        uprofile.avatar = ""
    if "cover_image" in request.FILES:
        cover_file = request.FILES["cover_image"]
        err = validate_uploaded_file(
            cover_file,
            label="Background cover image",
            allowed_extensions={".jpg", ".jpeg", ".png", ".webp", ".gif"},
            max_bytes=8 * 1024 * 1024,
        )
        if err:
            return Response({"detail": err}, status=400)
        uprofile.cover_image = cover_file
    elif data.get("remove_cover") in (True, "true", "1"):
        uprofile.cover_image = ""
    uprofile.save()

    try:
        sprofile = user.student_profile
    except StudentProfile.DoesNotExist:
        sprofile = None

    if sprofile is not None:
        if "level" in data:
            lvl = str(data.get("level", "")).strip()
            if lvl in {c[0] for c in StudentProfile.LEVEL_CHOICES}:
                sprofile.level = lvl
        if "department" in data:
            dept_slug = str(data.get("department", "")).strip()
            if dept_slug:
                dept = Department.objects.filter(slug=dept_slug).first()
                if dept:
                    sprofile.department = dept
        sprofile.save()

    return Response(me_payload(user, request))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_password_view(request):
    SessionAuthentication().enforce_csrf(request)
    user = request.user
    current_pw = str(request.data.get("current_password", ""))
    new_pw = str(request.data.get("new_password", ""))

    if not current_pw or not new_pw:
        return Response({"detail": "Enter your current password and new password."}, status=400)
    if not user.check_password(current_pw):
        return Response({"detail": "Your current password is incorrect."}, status=400)

    try:
        validate_password(new_pw, user=user)
    except DjangoValidationError as exc:
        return Response({"detail": " ".join(exc.messages)}, status=400)

    user.set_password(new_pw)
    user.save(update_fields=["password"])
    update_session_auth_hash(request, user)
    return Response({"detail": "Password updated successfully."})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    logout(request)
    return Response(status=status.HTTP_204_NO_CONTENT)
