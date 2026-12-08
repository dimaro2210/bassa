from django.contrib import admin
from django.db.models import Count
from django.utils import timezone

from .models import CandidateApplication, Election, ElectionConfig, ElectoralPosition, Vote


@admin.register(ElectionConfig)
class ElectionConfigAdmin(admin.ModelAdmin):
    list_display = ["faculty_bank_name", "faculty_account_name", "faculty_account_number", "updated_at"]

    def has_add_permission(self, request):
        return not ElectionConfig.objects.exists()


class ElectoralPositionInline(admin.TabularInline):
    model = ElectoralPosition
    extra = 1
    fields = ["title", "department", "level_requirement", "min_cgpa", "form_fee_naira", "display_order", "is_active"]


@admin.register(Election)
class ElectionAdmin(admin.ModelAdmin):
    list_display = [
        "title",
        "election_type",
        "session_label",
        "nominations_open",
        "voting_open",
        "show_results",
        "publish_announcement",
    ]
    list_filter = ["election_type", "nominations_open", "voting_open", "show_results", "publish_announcement"]
    list_editable = ["nominations_open", "voting_open", "show_results", "publish_announcement"]
    prepopulated_fields = {"slug": ["title"]}
    inlines = [ElectoralPositionInline]
    actions = ["publish_to_announcements"]

    @admin.action(description="Publish selected elections to Home Announcements")
    def publish_to_announcements(self, request, queryset):
        for election in queryset:
            election.publish_announcement = True
            election.sync_announcement()
            election.save(update_fields=["publish_announcement"])


@admin.register(ElectoralPosition)
class ElectoralPositionAdmin(admin.ModelAdmin):
    list_display = [
        "title",
        "election",
        "department",
        "min_cgpa",
        "form_fee_naira",
        "is_active",
        "display_order",
    ]
    list_filter = ["election__election_type", "election", "department", "is_active"]
    search_fields = ["title", "description"]


@admin.register(CandidateApplication)
class CandidateApplicationAdmin(admin.ModelAdmin):
    list_display = [
        "full_name",
        "matric_number",
        "position",
        "student_class",
        "cgpa",
        "office_status",
        "payment_method",
        "payment_status",
        "screening_status",
        "created_at",
    ]
    list_filter = [
        "screening_status",
        "payment_status",
        "payment_method",
        "office_status",
        "position__election__election_type",
        "department",
    ]
    search_fields = ["full_name", "matric_number", "payment_reference", "reasons_to_apply"]
    readonly_fields = ["payment_reference", "created_at", "paid_to_account"]
    actions = ["mark_payment_paid", "approve_for_ballot", "reject_application"]

    @admin.action(description="Mark Faculty payment as Paid & Verified")
    def mark_payment_paid(self, request, queryset):
        queryset.update(payment_status="PAID")

    @admin.action(description="Approve screened candidate for Ballot (requires Paid status)")
    def approve_for_ballot(self, request, queryset):
        queryset.update(screening_status="APPROVED", screened_at=timezone.now())

    @admin.action(description="Reject candidate application")
    def reject_application(self, request, queryset):
        queryset.update(screening_status="REJECTED", screened_at=timezone.now())


@admin.register(Vote)
class VoteAdmin(admin.ModelAdmin):
    list_display = ["position", "candidate", "voter", "cast_at"]
    list_filter = ["position__election", "position"]
    search_fields = ["voter__username", "voter__email", "candidate__full_name", "candidate__matric_number"]

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("position", "candidate", "voter")

    def changelist_view(self, request, extra_context=None):
        summary = (
            CandidateApplication.objects.filter(screening_status="APPROVED", payment_status="PAID")
            .annotate(total_votes=Count("votes_received"))
            .order_by("position__display_order", "-total_votes")
        )
        extra_context = extra_context or {}
        extra_context["vote_summary"] = summary
        return super().changelist_view(request, extra_context=extra_context)
