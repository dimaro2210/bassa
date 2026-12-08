"""
Read queries for the faculty hub.

Rule from the blueprint: views call services; services talk to the ORM.
Keeping queries here means business rules (what is "published", who is
the current HOD) live in one tested place.
"""
from django.db.models import Count, Prefetch, Q, QuerySet

from .models import (
    Announcement,
    ConstitutionVersion,
    Department,
    FacultyProfile,
    HistoryEvent,
    Programme,
    StaffMember,
)


def published_staff() -> QuerySet[StaffMember]:
    return StaffMember.objects.filter(is_published=True).select_related("department")


def get_profile() -> FacultyProfile | None:
    return FacultyProfile.objects.first()


def list_history() -> QuerySet[HistoryEvent]:
    return HistoryEvent.objects.all()


def list_departments() -> QuerySet[Department]:
    hods = published_staff().filter(is_hod=True, tenure_end__isnull=True)
    return (
        Department.objects.annotate(
            staff_count=Count("staff", filter=Q(staff__is_published=True)),
            programme_count=Count("programmes", distinct=True),
        )
        .prefetch_related(Prefetch("staff", queryset=hods, to_attr="current_hods"))
        .order_by("display_order", "name")
    )


def get_department(slug: str) -> Department | None:
    return (
        Department.objects.filter(slug=slug)
        .prefetch_related(
            Prefetch("programmes", queryset=Programme.objects.all()),
            Prefetch("staff", queryset=published_staff(), to_attr="published_staff"),
        )
        .first()
    )


def search_staff(query: str = "", department_slug: str = "") -> QuerySet[StaffMember]:
    staff = published_staff()
    if department_slug:
        staff = staff.filter(department__slug=department_slug)
    if query:
        staff = staff.filter(
            Q(full_name__icontains=query)
            | Q(position__icontains=query)
            | Q(department__name__icontains=query)
        )
    return staff


def latest_announcements(limit: int = 3) -> QuerySet[Announcement]:
    return Announcement.objects.filter(is_published=True)[:limit]


def current_constitution() -> ConstitutionVersion | None:
    return ConstitutionVersion.objects.filter(is_current=True).first()


def hub_stats() -> dict[str, int]:
    return {
        "departments": Department.objects.count(),
        "programmes": Programme.objects.count(),
        "staff": published_staff().count(),
        "announcements": Announcement.objects.filter(is_published=True).count(),
    }


def site_search(query: str, per_group: int = 5) -> dict[str, QuerySet]:
    """Simple grouped search (S18). Postgres full-text search replaces this later."""
    query = query.strip()
    if not query:
        return {"departments": Department.objects.none(), "staff": StaffMember.objects.none(),
                "announcements": Announcement.objects.none()}
    return {
        "departments": Department.objects.filter(
            Q(name__icontains=query) | Q(short_description__icontains=query)
        )[:per_group],
        "staff": search_staff(query)[:per_group],
        "announcements": Announcement.objects.filter(is_published=True).filter(
            Q(title__icontains=query) | Q(body__icontains=query)
        )[:per_group],
    }
