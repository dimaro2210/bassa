from django.contrib import admin
from django.db import transaction

from audit.models import record

from . import services
from .models import PublicationComment, PublicationPhoto, PublicPublication


class SoftwareAdminOnly(admin.ModelAdmin):
    """Strictly restricted to software admins (superusers) only."""

    def _is_software_admin(self, request) -> bool:
        return bool(request.user.is_active and request.user.is_superuser)

    def has_module_permission(self, request):
        return self._is_software_admin(request)

    def has_view_permission(self, request, obj=None):
        return self._is_software_admin(request)

    def has_add_permission(self, request):
        return self._is_software_admin(request)

    def has_change_permission(self, request, obj=None):
        return self._is_software_admin(request)

    def has_delete_permission(self, request, obj=None):
        return self._is_software_admin(request)


class PhotoInline(admin.TabularInline):
    model = PublicationPhoto
    extra = 0


@admin.register(PublicPublication)
class PublicPublicationAdmin(SoftwareAdminOnly):
    inlines = [PhotoInline]

    list_display = [
        "title",
        "publisher_type",
        "publisher_name",
        "media_kind",
        "is_pinned",
        "is_published",
        "published_at",
    ]
    list_filter = ["publisher_type", "media_kind", "is_pinned", "is_published", "is_sample"]
    search_fields = ["title", "publisher_name", "summary"]
    prepopulated_fields = {"slug": ("title",)}
    readonly_fields = ["uploaded_by", "created_at"]
    fieldsets = [
        (
            "Publication details",
            {"fields": ["title", "slug", "publisher_type", "publisher_name", "summary", "external_link"]},
        ),
        ("Soft-copy media", {"fields": ["media_kind", "image", "grid", "video"]}),
        ("Visibility & audit", {"fields": ["is_pinned", "is_published", "is_sample", "published_at", "uploaded_by", "created_at"]}),
    ]

    def save_model(self, request, obj, form, change):
        if not obj.uploaded_by_id:
            obj.uploaded_by = request.user
        super().save_model(request, obj, form, change)
        record(
            request.user,
            "PUBLICATION_UPDATED" if change else "PUBLICATION_UPLOADED",
            obj,
            after={"title": obj.title, "publisher_type": obj.publisher_type, "is_published": obj.is_published},
        )
        if obj.is_published:
            transaction.on_commit(services.notify_publication_created)


@admin.register(PublicationComment)
class PublicationCommentAdmin(SoftwareAdminOnly):
    """Read and remove comments. Nobody can write or reword one on someone's behalf."""

    list_display = ["body", "author", "publication", "created_at"]
    search_fields = ["body", "author__first_name", "author__last_name", "publication__title"]
    list_select_related = ["author", "publication"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
