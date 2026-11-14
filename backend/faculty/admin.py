from django.contrib import admin

from .models import (
    Announcement,
    ConstitutionVersion,
    Department,
    FacultyProfile,
    HistoryEvent,
    Programme,
    StaffMember,
)


@admin.register(FacultyProfile)
class FacultyProfileAdmin(admin.ModelAdmin):
    list_display = ["name", "dean_name", "updated_at"]

    def has_add_permission(self, request):
        # Only one profile row is allowed.
        return not FacultyProfile.objects.exists()


@admin.register(HistoryEvent)
class HistoryEventAdmin(admin.ModelAdmin):
    list_display = ["year", "title"]


class ProgrammeInline(admin.TabularInline):
    model = Programme
    extra = 1


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "display_order"]
    list_editable = ["display_order"]
    prepopulated_fields = {"slug": ["name"]}
    search_fields = ["name"]
    inlines = [ProgrammeInline]


@admin.register(StaffMember)
class StaffMemberAdmin(admin.ModelAdmin):
    list_display = ["display_name", "position", "department", "is_hod", "photo_consent", "is_published"]
    list_filter = ["department", "is_hod", "photo_consent", "is_published"]
    search_fields = ["full_name", "position"]


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ["title", "published_at", "is_published"]
    list_filter = ["is_published"]


@admin.register(ConstitutionVersion)
class ConstitutionVersionAdmin(admin.ModelAdmin):
    list_display = ["title", "version_label", "version_date", "is_current"]
