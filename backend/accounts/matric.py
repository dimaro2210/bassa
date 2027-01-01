"""
What a matric number looks like: UAT26/03/04/0001

The year of entry, the faculty (03), the department's code, then the student's
own number. The right shape only means it can be checked. It proves nothing:
see membership.py for what does.
"""
import re

from django.utils import timezone

FACULTY = "03"
FIRST_YEAR = 20
SHAPE = re.compile(r"UAT(\d{2})/(\d{2})/(\d{2})/(\d{3,5})")
EXAMPLE = "UAT26/03/04/0001"

# Codes the Faculty gave. Others can be added in Records > Departments.
DEPARTMENT_CODES = {
    "biochemistry": "01",
    "biology": "02",
    "chemistry": "03",
    "computer-science": "04",
    "mathematics": "05",
    "microbiology": "06",
    "physics": "07",
    "biotechnology": "08",
    "bio-technology": "08",
    "environmental-health": "10",
}


def fill_department_codes(Department) -> None:
    """Set the known codes on departments that have none."""
    for slug, code in DEPARTMENT_CODES.items():
        if not Department.objects.filter(matric_code=code).exists():
            Department.objects.filter(slug=slug, matric_code="").update(matric_code=code)


def tidy(text) -> str:
    """Capital letters, no spaces, and / between the parts."""
    return re.sub(r"\s+", "", str(text or "")).upper().replace("\\", "/").strip("/")


def problem_with(matric: str, department) -> str | None:
    """Why this tidy matric number cannot be right for this department (None when it is not in our list)."""
    parts = SHAPE.fullmatch(matric)
    if parts is None:
        return f"Write your matric number like this: {EXAMPLE}"
    year, faculty, code, _ = parts.groups()
    if not FIRST_YEAR <= int(year) <= timezone.localdate().year % 100:
        return f"UAT{year} is not a year of entry we know. Check the two numbers after UAT."
    if faculty != FACULTY:
        return f"Matric numbers in this faculty have /{FACULTY}/ after the year."
    from faculty.models import Department

    owner = Department.objects.filter(matric_code=code).first()
    if department is None:
        return f"The code {code} belongs to {owner.name}. Choose that department." if owner else None
    if department.matric_code and department.matric_code != code:
        return f"{department.name} matric numbers have the code {department.matric_code}, but yours has {code}."
    if owner and owner != department:
        return f"The code {code} belongs to {owner.name}, not {department.name}."
    if not department.matric_code and code in DEPARTMENT_CODES.values():
        return f"The code {code} does not belong to {department.name}."
    return None
