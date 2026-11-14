from django.contrib import admin

from .models import Fee, FeeSchedule, PaymentChannel, RedFlag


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
