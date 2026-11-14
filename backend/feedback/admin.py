"""
Moderator queue for Student Voice (blueprint D6 feedback queue, D7 detail).

Only moderators and super admins can open it. The student's message and
contact details are read-only; moderators set the status, assign a
reviewer, keep internal notes and write the public response. Every status
change is written to the audit log.
"""
from django import forms
from django.contrib import admin
from django.utils import timezone
from django.utils.html import format_html

from accounts.roles import MODERATOR

from . import services
from .models import OPEN_STATUSES, FeedbackSubmission, Status


def is_moderator(user) -> bool:
    return user.is_active and user.is_staff and (user.is_superuser or user.groups.filter(name=MODERATOR).exists())


class OverdueFilter(admin.SimpleListFilter):
    title = "deadline"
    parameter_name = "deadline"

    def lookups(self, request, model_admin):
        return [("overdue", "Overdue"), ("on_time", "Open and on time")]

    def queryset(self, request, queryset):
        now = timezone.now()
        if self.value() == "overdue":
            return queryset.filter(status__in=OPEN_STATUSES, response_due_by__lt=now)
        if self.value() == "on_time":
            return queryset.filter(status__in=OPEN_STATUSES, response_due_by__gte=now)
        return queryset


class FeedbackForm(forms.ModelForm):
    class Meta:
        model = FeedbackSubmission
        fields = ["status", "assigned_to", "internal_notes", "public_response"]

    def clean(self):
        data = super().clean()
        if data.get("status") == Status.RESPONDED and not (data.get("public_response") or "").strip():
            self.add_error("public_response", "Write the public response before marking this as Responded.")
        return data


@admin.register(FeedbackSubmission)
class FeedbackSubmissionAdmin(admin.ModelAdmin):
    form = FeedbackForm
    list_display = ["tracking_id", "category", "status", "created_at", "deadline", "assigned_to"]
    list_filter = [OverdueFilter, "status", "category"]
    search_fields = ["tracking_id"]
    date_hierarchy = "created_at"
    readonly_fields = [
        "tracking_id",
        "category",
        "reference",
        "created_at",
        "response_due_by",
        "responded_at",
        "message",
        "is_anonymous",
        "contact_name",
        "contact_email",
        "submitter",
    ]
    fieldsets = [
        ("Submission", {"fields": ["tracking_id", "category", "reference", "created_at", "response_due_by", "message"]}),
        ("Who sent it", {"fields": ["is_anonymous", "contact_name", "contact_email", "submitter"]}),
        ("Moderation", {"fields": ["status", "assigned_to", "internal_notes", "public_response", "responded_at"]}),
    ]

    @admin.display(description="Deadline", ordering="response_due_by")
    def deadline(self, obj):
        text = f"{timezone.localtime(obj.response_due_by):%d %b %Y %H:%M}"
        if obj.is_overdue:
            return format_html('<strong style="color:#dc0d0d">Overdue: {}</strong>', text)
        return text

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "assigned_to":
            from django.contrib.auth import get_user_model
            from django.db.models import Q

            kwargs["queryset"] = get_user_model().objects.filter(
                Q(is_superuser=True) | Q(groups__name=MODERATOR), is_active=True
            ).distinct()
        return super().formfield_for_foreignkey(db_field, request, **kwargs)

    def save_model(self, request, obj, form, change):
        old_status = FeedbackSubmission.objects.get(pk=obj.pk).status if change else obj.status
        super().save_model(request, obj, form, change)
        services.record_status_change(obj, old_status, request.user)

    # Students submit through the website only; nobody deletes their records here.
    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_module_permission(self, request):
        return is_moderator(request.user)

    def has_view_permission(self, request, obj=None):
        return is_moderator(request.user)

    def has_change_permission(self, request, obj=None):
        return is_moderator(request.user)
