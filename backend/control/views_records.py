"""
Super admin: simple forms for the records that used to need Django admin.

Each entry in RECORDS becomes a list and a form. The Django model does the
checking, so the rules are the same ones Django admin applies. Votes and the
audit log are left out on purpose: nobody edits those.
"""
from dataclasses import dataclass

from django import forms
from django.db import models, transaction
from django.db.models import ProtectedError, Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from audit.models import record
from blog.models import BlogCategory
from config.uploads import validate_uploaded_file
from faculty.models import ConstitutionVersion, Department, FacultyProfile, HistoryEvent, Programme, Semester, StaffMember
from leadership.models import Alumnus, Leader, Office
from publications.serializers import ALLOWED_IMAGE_EXTS, MAX_IMAGE_BYTES
from publications.services import clean_image

from .permissions import IsSuperAdmin

MAX_ROWS = 500
MAX_PDF_BYTES = 20 * 1024 * 1024


@dataclass(frozen=True)
class Records:
    label: str
    singular: str
    model: type[models.Model]
    fields: tuple[str, ...]
    search: tuple[str, ...]
    subtitle: str = ""
    single: bool = False  # exactly one row: edit only


RECORDS = {
    "faculty": Records(
        "Faculty and Dean", "Faculty", FacultyProfile,
        ("name", "association_name", "dean_photo", "dean_photo_consent"), ("name",), "association_name", single=True,
    ),
    "departments": Records(
        "Departments", "Department", Department,
        ("name", "short_description", "overview", "contact_email", "contact_phone", "office_location", "matric_code", "display_order"),
        ("name",), "office_location",
    ),
    "programmes": Records(
        "Programmes", "Programme", Programme, ("name", "award", "department", "duration_years"),
        ("name", "department__name"), "department",
    ),
    "staff": Records(
        "Staff", "Staff member", StaffMember,
        ("title", "full_name", "position", "department", "is_hod", "official_email", "official_phone", "photo",
         "photo_consent", "tenure_start", "tenure_end", "bio", "is_published"),
        ("full_name", "position", "department__name"), "position",
    ),
    "leaders": Records(
        "Student leaders", "Leader", Leader,
        ("full_name", "department", "level", "photo", "photo_consent", "phone", "whatsapp", "bio"),
        ("full_name",), "level",
    ),
    "offices": Records(
        "Offices", "Office", Office, ("name", "description", "display_order", "is_active"), ("name",), "description",
    ),
    "alumni": Records(
        "Alumni", "Alumnus", Alumnus,
        ("full_name", "department", "graduation_year", "current_role", "organization", "former_office", "advice",
         "photo", "photo_consent", "phone", "whatsapp", "linkedin_url", "is_featured", "is_published"),
        ("full_name", "organization", "current_role"), "current_role",
    ),
    "history": Records(
        "Faculty history", "Event", HistoryEvent, ("year", "title", "description"), ("title", "year"), "description",
    ),
    "constitution": Records(
        "Constitution", "Version", ConstitutionVersion,
        ("title", "version_label", "version_date", "file", "is_current"), ("title", "version_label"), "version_date",
    ),
    "semesters": Records(
        "Semesters", "Semester", Semester, ("name", "start_date", "end_date"), ("name",), "start_date",
    ),
    "blog-categories": Records(
        "Blog categories", "Category", BlogCategory, ("name", "display_order"), ("name",),
    ),
}


def _get(key: str) -> Records:
    if key not in RECORDS:
        raise Http404("No such records.")
    return RECORDS[key]


def _form_class(records: Records):
    class RecordForm(forms.ModelForm):
        def clean(self):
            data = super().clean()
            for name, field in self.fields.items():
                upload = data.get(name)
                if name not in self.changed_data or not upload or not isinstance(field, forms.FileField):
                    continue
                image = isinstance(field, forms.ImageField)
                problem = validate_uploaded_file(
                    upload,
                    label="Photo" if image else "File",
                    allowed_extensions=ALLOWED_IMAGE_EXTS if image else {".pdf"},
                    max_bytes=MAX_IMAGE_BYTES if image else MAX_PDF_BYTES,
                )
                if problem:
                    self.add_error(name, problem)
                elif image:
                    data[name] = clean_image(upload)
            return data

    return forms.modelform_factory(records.model, form=RecordForm, fields=records.fields)


def _kind(field) -> str:
    for cls, kind in (
        (models.ImageField, "image"), (models.FileField, "file"), (models.ForeignKey, "choice"),
        (models.BooleanField, "yesno"), (models.DateField, "date"), (models.TextField, "longtext"),
        (models.EmailField, "email"), (models.URLField, "url"), (models.IntegerField, "number"),
    ):
        if isinstance(field, cls):
            return kind
    return "text"


def _fields(records: Records) -> list[dict]:
    form = _form_class(records)()
    out = []
    for name in records.fields:
        field = records.model._meta.get_field(name)
        kind = _kind(field)
        out.append(
            {
                "name": name,
                "label": form.fields[name].label,
                "help": field.help_text,
                "kind": kind,
                "required": form.fields[name].required and kind != "yesno",
                "max_length": field.max_length if kind in ("text", "longtext", "email", "url") else None,
                "default": field.get_default() if field.has_default() and kind in ("yesno", "number", "text") else None,
                "choices": [{"value": o.pk, "label": str(o)} for o in field.related_model.objects.all()]
                if kind == "choice"
                else None,
            }
        )
    return out


def _row(records: Records, obj, request) -> dict:
    values = {}
    for name in records.fields:
        field = records.model._meta.get_field(name)
        value = getattr(obj, field.attname)
        if isinstance(field, models.FileField):
            value = request.build_absolute_uri(value.url) if value else None
        values[name] = value
    subtitle = getattr(obj, records.subtitle) if records.subtitle else ""
    return {"id": obj.pk, "title": str(obj), "subtitle": str(subtitle or "")[:120], "values": values}


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def record_types(request):
    return Response(
        {"results": [{"key": k, "label": r.label, "count": r.model.objects.count()} for k, r in RECORDS.items()]}
    )


def _save(request, records: Records, instance=None):
    form = _form_class(records)(request.data, request.FILES, instance=instance)
    with transaction.atomic():
        if records.model is ConstitutionVersion and form["is_current"].value() in (True, "true", "on"):
            # Only one edition can be the current one. Undone below if the form has a mistake.
            ConstitutionVersion.objects.filter(is_current=True).exclude(pk=form.instance.pk).update(is_current=False)
        if not form.is_valid():
            transaction.set_rollback(True)
            errors = {name: list(messages) for name, messages in form.errors.items() if name != "__all__"}
            detail = " ".join(form.non_field_errors()) or "Check the highlighted fields."
            return None, Response({**errors, "detail": detail}, status=400)
        obj = form.save()
        # Field names only: the audit log never holds personal details.
        record(request.user, "RECORD_UPDATED" if instance else "RECORD_ADDED", obj, after={"fields": form.changed_data})
    return obj, None


@api_view(["GET", "POST"])
@permission_classes([IsSuperAdmin])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def record_list(request, key: str):
    records = _get(key)
    if request.method == "POST":
        SessionAuthentication().enforce_csrf(request)
        if records.single:
            return Response({"detail": "This page has one entry. Edit it instead."}, status=400)
        obj, problem = _save(request, records)
        return problem or Response(_row(records, obj, request), status=status.HTTP_201_CREATED)

    rows = records.model.objects.all()
    query = request.query_params.get("q", "").strip()
    if query:
        match = Q()
        for name in records.search:
            match |= Q(**{f"{name}__icontains": query})
        rows = rows.filter(match)
    return Response(
        {
            "label": records.label,
            "singular": records.singular,
            "can_add": not records.single,
            "fields": _fields(records),
            "total": rows.count(),
            "results": [_row(records, obj, request) for obj in rows[:MAX_ROWS]],
        }
    )


@api_view(["PATCH", "DELETE"])
@permission_classes([IsSuperAdmin])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def record_detail(request, key: str, pk: int):
    """PATCH takes the whole form. Send <field>-clear=on to remove a photo or file."""
    SessionAuthentication().enforce_csrf(request)
    records = _get(key)
    obj = get_object_or_404(records.model, pk=pk)
    if request.method == "PATCH":
        obj, problem = _save(request, records, obj)
        return problem or Response(_row(records, obj, request))

    if records.single:
        return Response({"detail": "This entry cannot be deleted."}, status=400)
    try:
        with transaction.atomic():
            record(request.user, "RECORD_DELETED", obj)
            obj.delete()
    except ProtectedError:
        return Response(
            {"detail": f"{obj} is still used by other records, so it cannot be deleted."}, status=400
        )
    return Response(status=status.HTTP_204_NO_CONTENT)
