from django import forms
from django.contrib import admin

from accounts.roles import MODERATOR

from . import services
from .models import Fee, FeeSchedule, PaymentChannel, RedFlag, SafetyReport, SafetyStatus


def _is_moderator(user) -> bool:
    return user.is_active and user.is_staff and (user.is_superuser or user.groups.filter(name=MODERATOR).exists())


class SafetyReportForm(forms.ModelForm):
    class Meta:
        model = SafetyReport
        fields = ["status", "assigned_to", "internal_notes", "public_response"]

    def clean(self):
        data = super().clean()
        if data.get("status") == SafetyStatus.ACTION_TAKEN and not (data.get("public_response") or "").strip():
            self.add_error("public_response", "Write a public response before marking this as Action taken.")
        return data


@admin.register(SafetyReport)
class SafetyReportAdmin(admin.ModelAdmin):
    form = SafetyReportForm
    list_display = ["tracking_id", "category", "urgency", "accused_role", "status", "created_at", "assigned_to"]
    list_filter = ["status", "urgency", "category", "accused_role"]
    search_fields = ["tracking_id", "location_or_department"]
    date_hierarchy = "created_at"
    readonly_fields = [
        "tracking_id",
        "category",
        "urgency",
        "accused_role",
        "location_or_department",
        "description",
        "is_anonymous",
        "contact_name",
        "contact_email",
        "contact_phone",
        "submitter",
        "created_at",
        "responded_at",
    ]
    fieldsets = [
        (
            "Report",
            {
                "fields": [
                    "tracking_id",
                    "category",
                    "urgency",
                    "accused_role",
                    "location_or_department",
                    "created_at",
                    "description",
                ]
            },
        ),
        (
            "Confidential contact",
            {"fields": ["is_anonymous", "contact_name", "contact_email", "contact_phone", "submitter"]},
        ),
        (
            "Welfare & Ethics moderation",
            {"fields": ["status", "assigned_to", "internal_notes", "public_response", "responded_at"]},
        ),
    ]

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "assigned_to":
            from django.contrib.auth import get_user_model
            from django.db.models import Q

            kwargs["queryset"] = (
                get_user_model()
                .objects.filter(Q(is_superuser=True) | Q(groups__name=MODERATOR), is_active=True)
                .distinct()
            )
        return super().formfield_for_foreignkey(db_field, request, **kwargs)

    def save_model(self, request, obj, form, change):
        old_status = SafetyReport.objects.get(pk=obj.pk).status if change else obj.status
        super().save_model(request, obj, form, change)
        services.record_report_status_change(obj, old_status, request.user)

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_module_permission(self, request):
        return _is_moderator(request.user)

    def has_view_permission(self, request, obj=None):
        return _is_moderator(request.user)

    def has_change_permission(self, request, obj=None):
        return _is_moderator(request.user)


class FeeInline(admin.TabularInline):
    model = Fee
    extra = 1


@admin.register(FeeSchedule)
class FeeScheduleAdmin(admin.ModelAdmin):
    list_display = ["session_label", "effective_date", "verified_by", "last_verified", "is_sample", "is_current"]
    list_filter = ["is_current", "is_sample"]
    inlines = [FeeInline]


@admin.register(PaymentChannel)
class PaymentChannelAdmin(admin.ModelAdmin):
    list_display = ["name", "url", "display_order", "is_published"]
    list_editable = ["display_order", "is_published"]


@admin.register(RedFlag)
class RedFlagAdmin(admin.ModelAdmin):
    list_display = ["title", "display_order"]
    list_editable = ["display_order"]
