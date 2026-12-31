"""
Official student list: who may register and vote.

A matric number is easy to guess, so it is never enough on its own. The account
must also match the email on the list or, when the list has no email for that
student, the name.
"""
import csv
import io
import re
import unicodedata

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction

from faculty.models import Department

from .models import StudentRecord

MAX_ROWS = 20_000
MAX_ERRORS = 20
NO_MATCH = (
    "Your matric number, name and email do not match the official student list. "
    "Enter them as the Faculty has them, or contact the Electoral Commission."
)

HEADERS = {
    "matric_number": {"matric_number", "matric", "matric_no", "matriculation_number", "reg_no"},
    "full_name": {"full_name", "name", "student_name"},
    "email": {"email", "email_address", "student_email"},
    "department": {"department", "dept"},
}


class RosterError(ValueError):
    def __init__(self, message: str, errors: list[str] | None = None):
        super().__init__(message)
        self.errors = errors or []


def normalise_matric(text: str) -> str:
    return re.sub(r"\s+", "", str(text or "")).upper()


def _name_parts(name: str) -> set[str]:
    plain = unicodedata.normalize("NFKD", name or "")
    plain = "".join(c for c in plain if not unicodedata.combining(c)).casefold()
    return set(re.findall(r"[^\W\d_]+", plain))


def find_record(matric_number: str, full_name: str, email: str) -> StudentRecord | None:
    """
    Return the listed student these details belong to, or None. The matric
    number must already be in its normal form: it is unique per account in that
    form, so one listed student can never match two accounts.
    """
    entry = StudentRecord.objects.filter(matric_number=matric_number).first()
    if entry is None:
        return None
    if entry.email:
        return entry if entry.email.casefold() == (email or "").strip().casefold() else None
    listed = _name_parts(entry.full_name)
    shared = listed & _name_parts(full_name)
    return entry if listed and len(shared) >= min(2, len(listed)) else None


def _read_text(raw: bytes) -> str:
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        return raw.decode("cp1252", errors="replace")  # Excel's plain "CSV" on Windows


def parse_csv(raw: bytes) -> list[StudentRecord]:
    """Read the whole file and report every problem; nothing is saved here."""
    text = _read_text(raw)
    first_line = text.split("\n", 1)[0]
    delimiter = max(",;\t", key=first_line.count)
    try:
        rows = list(csv.reader(io.StringIO(text, newline=""), delimiter=delimiter))
    except csv.Error as exc:
        raise RosterError("This file could not be read as a CSV. Save it as CSV and try again.") from exc
    if not rows:
        raise RosterError("The file is empty.")

    columns: dict[str, int] = {}
    for index, header in enumerate(rows[0]):
        key = re.sub(r"[^a-z]+", "_", header.casefold()).strip("_")
        for field, names in HEADERS.items():
            if key in names:
                columns.setdefault(field, index)
    if "matric_number" not in columns or "full_name" not in columns:
        raise RosterError("The first row must have the column headings matric_number and full_name.")
    if len(rows) - 1 > MAX_ROWS:
        raise RosterError(f"The file has more than {MAX_ROWS:,} rows.")

    departments = {}
    for dept in Department.objects.all():
        departments[dept.name.casefold()] = dept
        departments[dept.slug] = dept

    records: list[StudentRecord] = []
    seen: dict[str, int] = {}
    errors: list[str] = []
    for number, row in enumerate(rows[1:], start=2):
        if not any(cell.strip() for cell in row):
            continue

        def cell(field: str) -> str:
            index = columns.get(field)
            return row[index].strip() if index is not None and index < len(row) else ""

        matric = normalise_matric(cell("matric_number"))
        name, email, dept_text = cell("full_name"), cell("email").lower(), cell("department")
        if not 5 <= len(matric) <= 40:
            errors.append(f"Row {number}: matric number is missing or not valid.")
        elif matric in seen:
            errors.append(f"Row {number}: {matric} is already on row {seen[matric]}.")
        seen.setdefault(matric, number)
        if not _name_parts(name) or len(name) > 200:
            errors.append(f"Row {number}: full name is missing or too long.")
        if email:
            try:
                validate_email(email)
            except ValidationError:
                errors.append(f"Row {number}: email address is not valid.")
        department = departments.get(dept_text.casefold()) if dept_text else None
        if dept_text and department is None:
            errors.append(f"Row {number}: department '{dept_text[:60]}' was not found.")
        records.append(StudentRecord(matric_number=matric, full_name=name, email=email, department=department))

    if errors:
        extra = len(errors) - MAX_ERRORS
        shown = errors[:MAX_ERRORS] + ([f"and {extra} more."] if extra > 0 else [])
        raise RosterError("Nothing was saved. Fix these rows and upload the file again.", shown)
    if not records:
        raise RosterError("The file has headings but no students.")
    return records


@transaction.atomic
def save_records(records: list[StudentRecord], *, replace: bool) -> None:
    if replace:
        StudentRecord.objects.all().delete()
    StudentRecord.objects.bulk_create(
        records,
        batch_size=500,
        update_conflicts=True,
        unique_fields=["matric_number"],
        update_fields=["full_name", "email", "department", "updated_at"],
    )
