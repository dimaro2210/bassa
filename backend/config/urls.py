from pathlib import Path

from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import include, path, re_path
from django.views.static import serve

admin.site.site_header = "Bassa administration"
admin.site.site_title = "Bassa admin"
admin.site.index_title = "Manage faculty content"


def spa_index(_request, *_args, **_kwargs):
    index_file = Path(settings.FRONTEND_DIST_DIR) / "index.html"
    if not index_file.exists():
        raise Http404("Frontend build not found.")
    return FileResponse(open(index_file, "rb"), content_type="text/html")


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("faculty.urls")),
    path("api/", include("scams.urls")),
    path("api/leadership/", include("leadership.urls")),
    path("api/auth/", include("accounts.urls")),
    path("api/control/", include("control.urls")),
    path("api/elections/", include("elections.urls")),
    path("api/feedback/", include("feedback.urls")),
    path("api/guides/", include("guides.urls")),
    path("api/blog/", include("blog.urls")),
    path("api/privacy/", include("privacy.urls")),
    path("api/publications/", include("publications.urls")),
    path("api/showcase/", include("showcase.urls")),
    # Serve uploaded/seeded media files cleanly across local dev and Render.
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]

if Path(settings.FRONTEND_DIST_DIR).exists():
    urlpatterns.append(re_path(r"^(?!api/|admin/|media/|static/).*$", spa_index))
