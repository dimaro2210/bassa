"""
Student Showcase API (Faculty App Store & Meet the Creatives).

All endpoints require an authenticated user so student builders' handles,
contacts, and app links are shared within the verified Faculty community.
Submissions enter PENDING status until approved in Django Admin.
"""
from django.db.models import Count, Exists, OuterRef, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import (
    AppCategory,
    CreativeCraft,
    CreativeProfile,
    ProjectRecommendation,
    StudentProject,
    SubmissionStatus,
)
from .serializers import (
    CreativeProfileSerializer,
    CreativeSubmitSerializer,
    ProjectSubmitSerializer,
    StudentProjectSerializer,
)


def _annotated_projects(user):
    return (
        StudentProject.objects.select_related("department")
        .annotate(
            recommend_count=Count("recommendations", distinct=True),
            user_recommended=Exists(
                ProjectRecommendation.objects.filter(project=OuterRef("pk"), user=user)
            ),
        )
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def showcase_hub(request):
    category = request.query_params.get("category", "").strip()
    craft = request.query_params.get("craft", "").strip()
    query = request.query_params.get("q", "").strip()

    projects = _annotated_projects(request.user).filter(status=SubmissionStatus.APPROVED)
    if category:
        projects = projects.filter(category=category)
    if query:
        projects = projects.filter(
            Q(title__icontains=query)
            | Q(tagline__icontains=query)
            | Q(description__icontains=query)
            | Q(builder_name__icontains=query)
            | Q(tech_stack__icontains=query)
        )

    creatives = CreativeProfile.objects.select_related("department").filter(status=SubmissionStatus.APPROVED)
    if craft:
        creatives = creatives.filter(craft=craft)
    if query:
        creatives = creatives.filter(
            Q(full_name__icontains=query)
            | Q(brand_name__icontains=query)
            | Q(bio__icontains=query)
            | Q(tiktok_handle__icontains=query)
            | Q(instagram_handle__icontains=query)
        )

    return Response(
        {
            "app_categories": [{"value": k, "label": v} for k, v in AppCategory.choices],
            "creative_crafts": [{"value": k, "label": v} for k, v in CreativeCraft.choices],
            "projects": StudentProjectSerializer(projects, many=True, context={"request": request}).data,
            "creatives": CreativeProfileSerializer(creatives, many=True, context={"request": request}).data,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def submit_project(request):
    SessionAuthentication().enforce_csrf(request)
    serializer = ProjectSubmitSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    project = StudentProject.objects.create(
        submitted_by=request.user,
        title=data["title"].strip(),
        tagline=data["tagline"].strip(),
        description=data["description"].strip(),
        category=data["category"],
        builder_name=data["builder_name"].strip(),
        department=data["department"],
        student_level=data["student_level"].strip(),
        tech_stack=data["tech_stack"].strip(),
        live_url=data["live_url"].strip(),
        download_url=data["download_url"].strip(),
        download_file=data.get("download_file") or "",
        source_url=data["source_url"].strip(),
        contact_whatsapp=data["contact_whatsapp"].strip(),
        icon=data.get("icon") or "",
        photo_consent=bool(data.get("photo_consent", True)),
        status=SubmissionStatus.PENDING,
        is_sample=False,
    )
    return Response(
        {
            "detail": "Your app/project was submitted and is awaiting admin approval.",
            "project": StudentProjectSerializer(project, context={"request": request}).data,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def toggle_recommend_project(request, pk: int):
    SessionAuthentication().enforce_csrf(request)
    project = get_object_or_404(StudentProject, pk=pk, status=SubmissionStatus.APPROVED)
    existing = ProjectRecommendation.objects.filter(project=project, user=request.user).first()
    if existing:
        existing.delete()
        recommended = False
    else:
        ProjectRecommendation.objects.create(project=project, user=request.user)
        recommended = True

    count = ProjectRecommendation.objects.filter(project=project).count()
    return Response({"recommended": recommended, "recommend_count": count})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def submit_creative(request):
    SessionAuthentication().enforce_csrf(request)
    serializer = CreativeSubmitSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    profile = CreativeProfile.objects.create(
        submitted_by=request.user,
        full_name=data["full_name"].strip(),
        brand_name=data["brand_name"].strip(),
        craft=data["craft"],
        department=data["department"],
        student_level=data["student_level"].strip(),
        bio=data["bio"].strip(),
        avatar=data.get("avatar") or "",
        photo_consent=bool(data.get("photo_consent", True)),
        tiktok_handle=data["tiktok_handle"].strip(),
        instagram_handle=data["instagram_handle"].strip(),
        youtube_url=data["youtube_url"].strip(),
        x_handle=data["x_handle"].strip(),
        portfolio_url=data["portfolio_url"].strip(),
        whatsapp=data["whatsapp"].strip(),
        status=SubmissionStatus.PENDING,
        is_sample=False,
    )
    return Response(
        {
            "detail": "Your creative profile was submitted and is awaiting admin approval.",
            "creative": CreativeProfileSerializer(profile, context={"request": request}).data,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_submissions(request):
    projects = _annotated_projects(request.user).filter(submitted_by=request.user)
    creatives = CreativeProfile.objects.select_related("department").filter(submitted_by=request.user)
    return Response(
        {
            "projects": StudentProjectSerializer(projects, many=True, context={"request": request}).data,
            "creatives": CreativeProfileSerializer(creatives, many=True, context={"request": request}).data,
        }
    )
