"""
Admin for student leadership, including the tenure manager (blueprint D8).

Tenures are read-only here. Super admins change holders with the "Change
holder" and "End current tenure" buttons on each office, which call the
tested service functions and write the audit log.
"""
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path, reverse
from django.utils.html import format_html

from . import services
from .forms import ChangeTenureForm, EndTenureForm
from .models import Alumnus, Leader, Office, Tenure


class TenureInline(admin.TabularInline):
    model = Tenure
    fields = ["session_label", "leader", "start_date", "end_date"]
    readonly_fields = fields
    extra = 0
    can_delete = False
    show_change_link = True
    ordering = ["-start_date"]

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Office)
class OfficeAdmin(admin.ModelAdmin):
    list_display = ["name", "current_holder", "display_order", "is_active", "tenure_actions"]
    list_editable = ["display_order"]
    prepopulated_fields = {"slug": ["name"]}
    inlines = [TenureInline]

    @admin.display(description="Current holder")
    def current_holder(self, obj):
        current = obj.tenures.filter(end_date__isnull=True).select_related("leader").first()
        return f"{current.leader} ({current.session_label})" if current else "Vacant"

    @admin.display(description="Tenure")
    def tenure_actions(self, obj):
        change = reverse("admin:leadership_office_change_holder", args=[obj.pk])
        end = reverse("admin:leadership_office_end_tenure", args=[obj.pk])
        return format_html('<a class="button" href="{}">Change holder</a>&nbsp;<a class="button" href="{}">End current tenure</a>', change, end)

    def get_urls(self):
        custom = [
            path("<int:pk>/change-holder/", self.admin_site.admin_view(self.change_holder_view), name="leadership_office_change_holder"),
            path("<int:pk>/end-tenure/", self.admin_site.admin_view(self.end_tenure_view), name="leadership_office_end_tenure"),
        ]
        return custom + super().get_urls()

    def _require_super_admin(self, request):
        # Blueprint D8: only super admins manage tenures.
        if not request.user.is_superuser:
            raise PermissionDenied

    def _render(self, request, office, form, title, submit_label):
        context = {
            **self.admin_site.each_context(request),
            "opts": self.model._meta,
            "office": office,
            "form": form,
            "title": title,
            "submit_label": submit_label,
            "current": office.tenures.filter(end_date__isnull=True).select_related("leader").first(),
        }
        return render(request, "admin/leadership/tenure_form.html", context)

    def change_holder_view(self, request, pk):
        self._require_super_admin(request)
        office = get_object_or_404(Office, pk=pk)
        form = ChangeTenureForm(request.POST or None)
        if request.method == "POST" and form.is_valid():
            data = form.cleaned_data
            try:
                # One transaction: a rejected change must not leave a new leader behind.
                with transaction.atomic():
                    leader = data["leader"] or Leader.objects.create(full_name=data["new_leader_name"].strip())
                    services.change_tenure(
                        office, leader, data["session_label"], data["start_date"], data["philosophy"], actor=request.user
                    )
            except services.TenureError as error:
                form.add_error("start_date", str(error))
            else:
                messages.success(request, f"{leader} is now {office} for {data['session_label']}.")
                return redirect("admin:leadership_office_changelist")
        return self._render(request, office, form, f"Change holder: {office}", "Save new holder")

    def end_tenure_view(self, request, pk):
        self._require_super_admin(request)
        office = get_object_or_404(Office, pk=pk)
        form = EndTenureForm(request.POST or None)
        if request.method == "POST" and form.is_valid():
            try:
                services.end_current_tenure(office, form.cleaned_data["end_date"], actor=request.user)
            except services.TenureError as error:
                form.add_error("end_date", str(error))
            else:
                messages.success(request, f"The {office} office is now vacant.")
                return redirect("admin:leadership_office_changelist")
        return self._render(request, office, form, f"End current tenure: {office}", "End tenure")


@admin.register(Leader)
class LeaderAdmin(admin.ModelAdmin):
    list_display = ["full_name", "department", "level", "phone", "whatsapp", "photo_consent"]
    list_filter = ["photo_consent", "department", "level"]
    search_fields = ["full_name", "level", "phone", "whatsapp"]


@admin.register(Tenure)
class TenureAdmin(admin.ModelAdmin):
    """Only the philosophy text can be edited. Dates change through the office buttons."""

    list_display = ["office", "leader", "session_label", "start_date", "end_date"]
    list_filter = ["office", "session_label"]
    readonly_fields = ["office", "leader", "session_label", "start_date", "end_date"]
    fields = readonly_fields + ["philosophy"]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Alumnus)
class AlumnusAdmin(admin.ModelAdmin):
    list_display = ["full_name", "graduation_year", "department", "current_role", "is_featured", "is_published", "photo_consent"]
    list_filter = ["graduation_year", "department", "is_featured", "is_published", "photo_consent"]
    search_fields = ["full_name", "current_role", "organization", "former_office"]
