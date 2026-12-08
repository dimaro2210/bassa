from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Bassa administration"
admin.site.site_title = "Bassa admin"
admin.site.index_title = "Manage faculty content"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("faculty.urls")),
    path("api/", include("scams.urls")),
    path("api/leadership/", include("leadership.urls")),
    path("api/auth/", include("accounts.urls")),
    path("api/elections/", include("elections.urls")),
    path("api/feedback/", include("feedback.urls")),
    path("api/guides/", include("guides.urls")),
    path("api/blog/", include("blog.urls")),
    path("api/privacy/", include("privacy.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
