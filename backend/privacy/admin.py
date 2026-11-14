from django.contrib import admin

from . import services
from .models import RemovalRequest


@admin.register(RemovalRequest)
class RemovalRequestAdmin(admin.ModelAdmin):
    """Super admins only: these requests contain personal data."""

    list_display = ["reference", "relationship", "status", "created_at", "completed_at"]
    list_filter = ["status", "relationship"]
    search_fields = ["reference", "email", "full_name"]
    readonly_fields = ["reference", "full_name", "email", "relationship", "details", "created_at", "completed_at", "handled_by"]
    fields = readonly_fields + ["status", "resolution_note"]

    def save_model(self, request, obj, form, change):
        old_status = RemovalRequest.objects.get(pk=obj.pk).status if change else obj.status
        super().save_model(request, obj, form, change)
        services.record_status_change(obj, old_status, request.user)

    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
