"""Profiles members can see of each other: the basics only, never how to reach someone."""
from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from publications.services import display_name, published_publications
from publications.tagging import posts_by

from .access import SignedIn


@api_view(["GET"])
@permission_classes([SignedIn])
def person(request, handle: str):
    """
    Every field is chosen here on purpose. Email, phone, WhatsApp, matric number,
    login name and admin role are private: do not add them.
    """
    user = get_object_or_404(
        get_user_model().objects.select_related("profile", "student_profile__department"),
        profile__handle=handle.lower(),
        is_active=True,
    )
    student = getattr(user, "student_profile", None)

    def link(file):
        return request.build_absolute_uri(file.url) if file else None

    return Response(
        {
            "handle": user.profile.handle,
            "name": display_name(user),
            "avatar_url": link(user.profile.avatar),
            "cover_url": link(user.profile.cover_image),
            "bio": user.profile.bio,
            "department": student.department.name if student and student.department else "",
            "level": student.level if student else "",
            "joined": user.date_joined.date().replace(day=1),
            "post_count": posts_by(published_publications(), user.profile.handle).count(),
            "is_me": user.pk == request.user.pk,
        }
    )
