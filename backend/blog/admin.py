"""
Blog admin: content list (D2) and review queue (D4).

Same workflow as guides: editors write and "Submit for review", moderators
"Publish", "Request changes" or "Archive". Filter by "In review" to see the
review queue.
"""
from django.contrib import admin, messages

from content.workflow import ContentStatus, WorkflowError, can_edit, can_publish

from . import services
from .models import BlogCategory, BlogPost


def _run(modeladmin, request, queryset, to, success):
    done = 0
    for post in queryset:
        try:
            services.transition(post, to, request.user)
            done += 1
        except WorkflowError as error:
            modeladmin.message_user(request, f"{post}: {error}", messages.ERROR)
    if done:
        modeladmin.message_user(request, f"{done} post(s) {success}.", messages.SUCCESS)


@admin.action(description="Submit for review")
def submit_for_review(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, ContentStatus.IN_REVIEW, "sent for review")


@admin.action(description="Publish")
def publish(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, ContentStatus.PUBLISHED, "published")


@admin.action(description="Request changes (back to draft)")
def request_changes(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, ContentStatus.DRAFT, "returned to draft")


@admin.action(description="Archive")
def archive(modeladmin, request, queryset):
    _run(modeladmin, request, queryset, ContentStatus.ARCHIVED, "archived")


@admin.register(BlogCategory)
class BlogCategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "display_order"]
    list_editable = ["display_order"]
    prepopulated_fields = {"slug": ["name"]}

    def has_module_permission(self, request):
        return request.user.is_staff and can_publish(request.user)

    has_view_permission = has_add_permission = has_change_permission = has_delete_permission = (
        lambda self, request, obj=None: request.user.is_staff and can_publish(request.user)
    )


@admin.register(BlogPost)
class BlogPostAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "status", "byline", "published_at", "updated_at"]
    list_filter = ["status", "category", "is_sample"]
    search_fields = ["title", "excerpt"]
    prepopulated_fields = {"slug": ["title"]}
    readonly_fields = ["status", "published_at", "publish_check"]
    fields = [
        "title", "slug", "category", "excerpt", "body", "cover_image", "cover_alt",
        "author", "author_display", "is_sample", "status", "published_at", "publish_check",
    ]
    actions = [submit_for_review, publish, request_changes, archive]

    @admin.display(description="Ready to publish?")
    def publish_check(self, obj):
        if obj.pk is None:
            return "Save the post first."
        problems = services.publish_problems(obj)
        return "Yes" if not problems else " ".join(problems)

    def get_changeform_initial_data(self, request):
        return {"author": request.user.pk}

    def has_module_permission(self, request):
        return request.user.is_staff and can_edit(request.user)

    def has_view_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_add_permission(self, request):
        return self.has_module_permission(request)

    def has_change_permission(self, request, obj=None):
        if not self.has_module_permission(request):
            return False
        if obj is None or can_publish(request.user):
            return True
        return obj.status == ContentStatus.DRAFT

    def has_delete_permission(self, request, obj=None):
        return can_publish(request.user) and (obj is None or obj.status != ContentStatus.PUBLISHED)
