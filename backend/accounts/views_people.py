"""Profiles members can see of each other: the basics only, never how to reach someone."""
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from publications.services import published_publications
from publications.tagging import posts_by

from .access import SignedIn
from .handles import ASSOCIATION, avatar_link
from .follows import counts_for, find_person, name_of, record_visit
from .models import Follow


@api_view(["GET"])
@permission_classes([SignedIn])
def person(request, handle: str):
    """
    Every field is chosen here on purpose. Email, phone, WhatsApp, matric number,
    login name and admin role are private: do not add them.
    """
    profile = find_person(handle)
    user = profile.user
    record_visit(user, request.user)
    student = getattr(user, "student_profile", None)
    return Response(
        {
            "handle": profile.handle,
            "name": name_of(user),
            "avatar_url": avatar_link(request, profile),
            "cover_url": request.build_absolute_uri(profile.cover_image.url) if profile.cover_image else None,
            "bio": profile.bio,
            "department": student.department.name if student and student.department else "",
            "level": student.level if student else "",
            "joined": user.date_joined.date().replace(day=1),
            "post_count": posts_by(published_publications(), profile.handle).count(),
            **counts_for(user),
            "is_following": Follow.objects.filter(follower=request.user, followed=user).exists(),
            "follows_me": Follow.objects.filter(follower=user, followed=request.user).exists(),
            "is_official": profile.handle == ASSOCIATION,
            "is_me": user.pk == request.user.pk,
        }
    )
