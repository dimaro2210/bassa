from pathlib import Path

from django.conf import settings
from django.contrib import admin
from django.core.files.storage import storages
from django.db.models import Q
from django.http import FileResponse, Http404, HttpResponseForbidden
from django.shortcuts import redirect
from django.urls import include, path, re_path
from django.views.static import serve

from accounts.roles import admin_branches_for, admin_ready, is_super_admin
from elections.models import CandidateApplication
from feedback.models import FeedbackSubmission

from .realtime import ensure_realtime_signals, realtime_stream

ensure_realtime_signals()

admin.site.site_header = "Bassa administration"
admin.site.site_title = "Bassa admin"
admin.site.index_title = "Manage faculty content"


# Uploaded files live on the site's own origin, so only types a browser shows
# passively are displayed inline. Everything else (HTML, SVG, scripts, any
# unknown type) is sent as a download so it can never run as a page here.
INLINE_MEDIA_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif",
    ".mp4", ".webm", ".mov", ".mp3", ".ogg", ".pdf",
}

PRIVATE_ELECTORAL_PREFIXES = (
    "elections/documents/",
    "elections/testimonials/",
    "elections/receipts/",
)
PRIVATE_FEEDBACK_PREFIX = "feedback/"


def _can_access_private_media(user, clean_path: str) -> bool:
    if not user or not user.is_authenticated or not user.is_active:
        return False
    if not admin_ready(user):
        return False
    if is_super_admin(user):
        return True
    branches = set(admin_branches_for(user))
    if clean_path.startswith(PRIVATE_ELECTORAL_PREFIXES):
        if "electoral" in branches:
            return True
        return CandidateApplication.objects.filter(applicant=user).filter(
            Q(supporting_document=clean_path)
            | Q(testimonial=clean_path)
            | Q(payment_receipt=clean_path)
        ).exists()
    if clean_path.startswith(PRIVATE_FEEDBACK_PREFIX):
        if "alert" in branches:
            return True
        return FeedbackSubmission.objects.filter(submitter=user, image=clean_path).exists()
    return True


def serve_media(request, path):
    clean_path = Path(path).as_posix().lstrip("/")
    if ".." in Path(clean_path).parts:
        raise Http404("Invalid media path.")

    is_private = clean_path.startswith(PRIVATE_ELECTORAL_PREFIXES) or clean_path.startswith(PRIVATE_FEEDBACK_PREFIX)
    if is_private and not _can_access_private_media(request.user, clean_path):
        return HttpResponseForbidden("Authentication and authorization required to access this document.")

    if settings.CLOUDINARY_URL:
        backend = storages["private_media"] if is_private else storages["default"]
        if not is_private and not backend.url(clean_path).startswith(settings.MEDIA_URL):
            return redirect(backend.url(clean_path))
        try:
            response = FileResponse(backend.open(clean_path))
        except FileNotFoundError as error:
            raise Http404("File not found.") from error
        return _media_headers(response, clean_path, is_private)
    if settings.S3_MEDIA_ENABLED:
        backend = storages["private_media"] if is_private else storages["default"]
        return redirect(backend.url(clean_path))

    return _media_headers(serve(request, clean_path, document_root=settings.MEDIA_ROOT), clean_path, is_private)


def _media_headers(response, clean_path: str, is_private: bool):
    if Path(clean_path).suffix.lower() not in INLINE_MEDIA_EXTENSIONS:
        response["Content-Type"] = "application/octet-stream"
        response["Content-Disposition"] = f'attachment; filename="{Path(clean_path).name}"'
    response["X-Content-Type-Options"] = "nosniff"
    # Uploads get a new name when replaced, so public ones can be kept for a while.
    response["Cache-Control"] = "private, no-store" if is_private else "public, max-age=86400"
    return response


def _page(name: str):
    index_file = Path(settings.FRONTEND_DIST_DIR) / name
    if not index_file.exists():
        raise Http404("Frontend build not found.")
    response = FileResponse(open(index_file, "rb"), content_type="text/html")
    # Always check for a new version: this file names the current page scripts.
    response["Cache-Control"] = "no-cache"
    return response


def admin_index(_request, *_args, **_kwargs):
    """The admin panel: its own page and scripts, separate from the main site."""
    response = _page("admin.html")
    response["X-Robots-Tag"] = "noindex, nofollow"
    return response


def spa_index(request, *_args, **_kwargs):
    # On its own address, such as admin.example.com, every page is the panel.
    if settings.ADMIN_SITE_HOST and request.get_host().split(":")[0] == settings.ADMIN_SITE_HOST:
        return admin_index(request)
    return _page("index.html")


urlpatterns = [
    # Technical team only. Everyone else uses the admin panel at /admin.
    path("django-admin/", admin.site.urls),
    path("api/", include("faculty.urls")),
    path("api/", include("scams.urls")),
    path("api/leadership/", include("leadership.urls")),
    path("api/auth/", include("accounts.urls")),
    path("api/people/", include("accounts.urls_people")),
    path("api/control/", include("control.urls")),
    path("api/elections/", include("elections.urls")),
    path("api/feedback/", include("feedback.urls")),
    path("api/guides/", include("guides.urls")),
    path("api/blog/", include("blog.urls")),
    path("api/privacy/", include("privacy.urls")),
    path("api/publications/", include("publications.urls")),
    path("api/realtime/stream/", realtime_stream, name="realtime-stream"),
    path("api/showcase/", include("showcase.urls")),
    path("api/commercials/", include("commercials.urls")),
    path("api/support/", include("support.urls")),
    # Serve uploaded/seeded media files cleanly across local dev and Render.
    re_path(r"^media/(?P<path>.*)$", serve_media),
]

if Path(settings.FRONTEND_DIST_DIR).exists():
    urlpatterns += [
        re_path(r"^admin(?:/.*)?$", admin_index),
        re_path(r"^(?!api/|django-admin/|media/|static/|assets/).*$", spa_index),
    ]
