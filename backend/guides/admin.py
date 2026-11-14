"""
Guide editor and review queue (blueprint D3 step editor, D4 review queue,
D5 guide verification).

Editors write guides and their steps, then use "Submit for review".
Moderators publish, request changes or archive. The status field is never
edited by hand: every move goes through services.transition, which checks
the role and the publish gate and writes the audit log.
"""
from django.contrib import admin, messages
from django.utils import timezone
from django.utils.html import format_html

from . import services
from .models import ContentStatus, Guide, GuideStep, GuideVerification


class StepInline(admin.StackedInline):
    model = GuideStep
    extra = 1
    fields = ["order", "title", "body", "screenshot", "screenshot_alt"]


class VerificationInline(admin.TabularInline):
    model = GuideVerification
    extra = 0
    can_delete = False
    fields = ["verified_at", "verified_by", "note"]
    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False


def _run(modeladmin, request, queryset, action, success):
    done = 0
    for guide in queryset:
        try:
            action(guide)
            done += 1
        except services.WorkflowError as error:
            modeladmin.message_user(request, f"{guide}: {error}", messages.ERROR)
    if done:
        modeladmin.message_user(request, f"{done} guide(s) {success}.", messages.SUCCESS)


@admin.action(description="Submit for review")
def submit_for_review(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, lambda g: services.transition(g, ContentStatus.IN_REVIEW, request.user), "sent for review")


@admin.action(description="Publish")
def publish(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, lambda g: services.transition(g, ContentStatus.PUBLISHED, request.user), "published")


@admin.action(description="Request changes (back to draft)")
def request_changes(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, lambda g: services.transition(g, ContentStatus.DRAFT, request.user), "returned to draft")


@admin.action(description="Archive")
def archive(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, lambda g: services.transition(g, ContentStatus.ARCHIVED, request.user), "archived")


@admin.action(description="Mark verified today")
def mark_verified(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, lambda g: services.mark_verified(g, request.user), "marked verified today")


@admin.register(Guide)
class GuideAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "status", "owner", "verified", "published_at"]
    list_filter = ["status", "category", "is_sample"]
    search_fields = ["title", "summary"]
    prepopulated_fields = {"slug": ["title"]}
    readonly_fields = ["status", "last_verified_at", "published_at", "publish_check"]
    fields = ["title", "slug", "summary", "category", "owner", "is_sample", "status", "last_verified_at", "published_at", "publish_check"]
    inlines = [StepInline, VerificationInline]
    actions = [submit_for_review, publish, request_changes, archive, mark_verified]
    # D5: oldest verification first, so stale guides rise to the top.
    ordering = ["last_verified_at"]

    @admin.display(description="Last verified", ordering="last_verified_at")
    def verified(self, obj):
        if obj.last_verified_at is None:
            return format_html('<strong style="color:#dc0d0d">{}</strong>', "Never")
        text = f"{timezone.localtime(obj.last_verified_at):%d %b %Y}"
        if obj.is_stale:
            return format_html('<strong style="color:#dc0d0d">{} (needs re-check)</strong>', text)
        return text

    @admin.display(description="Ready to publish?")
    def publish_check(self, obj):
        if obj.pk is None:
            return "Save the guide first."
        problems = services.publish_problems(obj)
        return "Yes" if not problems else " ".join(problems)

    def get_changeform_initial_data(self, request):
        return {"owner": request.user.pk}

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("owner")

    # Editors and moderators can open the module; only moderators can edit
    # guides that are in review or published.
    def has_module_permission(self, request):
        return request.user.is_staff and services.can_edit(request.user)

    def has_view_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_add_permission(self, request):
        return self.has_module_permission(request)

    def has_change_permission(self, request, obj=None):
        if not self.has_module_permission(request):
            return False
        if obj is None or services.can_publish(request.user):
            return True
        return obj.status == ContentStatus.DRAFT

    def has_delete_permission(self, request, obj=None):
        return services.can_publish(request.user) and (obj is None or obj.status != ContentStatus.PUBLISHED)
