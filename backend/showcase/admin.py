from django.contrib import admin

from .models import CreativeProfile, ProjectRecommendation, StudentProject, SubmissionStatus


@admin.register(StudentProject)
class StudentProjectAdmin(admin.ModelAdmin):
    list_display = [
        "title",
        "builder_name",
        "category",
        "department",
        "status",
        "is_featured",
        "is_sample",
        "created_at",
    ]
    list_filter = ["status", "category", "is_featured", "department", "is_sample"]
    search_fields = ["title", "tagline", "description", "builder_name", "tech_stack"]
    actions = ["approve_selected", "reject_selected", "feature_selected"]

    @admin.action(description="Approve selected student apps/projects")
    def approve_selected(self, request, queryset):
        updated = queryset.update(status=SubmissionStatus.APPROVED)
        self.message_user(request, f"Approved {updated} project(s).")

    @admin.action(description="Reject selected student apps/projects")
    def reject_selected(self, request, queryset):
        updated = queryset.update(status=SubmissionStatus.REJECTED)
        self.message_user(request, f"Rejected {updated} project(s).")

    @admin.action(description="Mark selected as Featured in App Store")
    def feature_selected(self, request, queryset):
        updated = queryset.update(status=SubmissionStatus.APPROVED, is_featured=True)
        self.message_user(request, f"Approved and featured {updated} project(s).")


@admin.register(CreativeProfile)
class CreativeProfileAdmin(admin.ModelAdmin):
    list_display = [
        "full_name",
        "brand_name",
        "craft",
        "department",
        "status",
        "is_featured",
        "is_sample",
        "created_at",
    ]
    list_filter = ["status", "craft", "is_featured", "department", "is_sample"]
    search_fields = ["full_name", "brand_name", "bio", "tiktok_handle", "instagram_handle"]
    actions = ["approve_selected", "reject_selected", "feature_selected"]

    @admin.action(description="Approve selected creative profiles")
    def approve_selected(self, request, queryset):
        updated = queryset.update(status=SubmissionStatus.APPROVED)
        self.message_user(request, f"Approved {updated} creative profile(s).")

    @admin.action(description="Reject selected creative profiles")
    def reject_selected(self, request, queryset):
        updated = queryset.update(status=SubmissionStatus.REJECTED)
        self.message_user(request, f"Rejected {updated} creative profile(s).")

    @admin.action(description="Mark selected as Featured Creatives")
    def feature_selected(self, request, queryset):
        updated = queryset.update(status=SubmissionStatus.APPROVED, is_featured=True)
        self.message_user(request, f"Approved and featured {updated} creative profile(s).")


@admin.register(ProjectRecommendation)
class ProjectRecommendationAdmin(admin.ModelAdmin):
    list_display = ["project", "user", "created_at"]
    list_filter = ["created_at"]
