"""
Leadership business rules (blueprint section 6.1).

All tenure changes go through these functions so the rules live in one
tested place:

* at most one open tenure per office;
* a new tenure cannot start before the current one started;
* a new tenure cannot overlap the last closed tenure;
* the change and its audit log row succeed or fail together.
"""
from datetime import date, timedelta

from django.db import transaction
from django.db.models import Prefetch, Q, QuerySet

from audit.models import record

from .models import Alumnus, Leader, Office, Tenure


class TenureError(ValueError):
    """A tenure change broke a rule. The message is safe to show to admins."""


def _snapshot(tenure: Tenure | None) -> dict | None:
    if tenure is None:
        return None
    return {
        "tenure_id": tenure.pk,
        "leader_id": tenure.leader_id,
        "session": tenure.session_label,
        "start": tenure.start_date.isoformat(),
        "end": tenure.end_date.isoformat() if tenure.end_date else None,
    }


@transaction.atomic
def change_tenure(
    office: Office,
    leader: Leader,
    session_label: str,
    start_date: date,
    philosophy: str = "",
    actor=None,
) -> Tenure:
    """Hand an office to a new leader, closing the current tenure the day before."""
    # Lock the office row so two admins cannot change the same office at once.
    Office.objects.select_for_update().get(pk=office.pk)

    current = Tenure.objects.select_for_update().filter(office=office, end_date__isnull=True).first()
    before = _snapshot(current)

    if current is not None:
        if start_date <= current.start_date:
            raise TenureError(
                f"The new tenure must start after the current one, which started on "
                f"{current.start_date:%d %B %Y}."
            )
        current.end_date = start_date - timedelta(days=1)
        current.save(update_fields=["end_date"])
    else:
        last_closed = Tenure.objects.filter(office=office).order_by("-end_date").first()
        if last_closed is not None and start_date <= last_closed.end_date:
            raise TenureError(
                f"The new tenure must start after the last one ended on "
                f"{last_closed.end_date:%d %B %Y}."
            )

    new = Tenure.objects.create(
        office=office,
        leader=leader,
        session_label=session_label.strip(),
        start_date=start_date,
        philosophy=philosophy.strip(),
    )
    record(actor, "TENURE_CHANGED", office, before=before, after=_snapshot(new))
    return new


@transaction.atomic
def end_current_tenure(office: Office, end_date: date, actor=None) -> Tenure:
    """Close the current tenure and leave the office vacant."""
    Office.objects.select_for_update().get(pk=office.pk)
    current = Tenure.objects.select_for_update().filter(office=office, end_date__isnull=True).first()
    if current is None:
        raise TenureError("This office has no current holder.")
    if end_date < current.start_date:
        raise TenureError(
            f"The end date cannot be before the tenure started on {current.start_date:%d %B %Y}."
        )
    before = _snapshot(current)
    current.end_date = end_date
    current.save(update_fields=["end_date"])
    record(actor, "TENURE_ENDED", office, before=before, after=_snapshot(current))
    return current


# ---------- Read queries ----------

def _tenures_with_people() -> QuerySet[Tenure]:
    return Tenure.objects.select_related("leader", "leader__department", "office")


def offices_with_current_holder() -> QuerySet[Office]:
    current = _tenures_with_people().filter(end_date__isnull=True)
    return Office.objects.filter(is_active=True).prefetch_related(
        Prefetch("tenures", queryset=current, to_attr="current_tenures")
    )


def past_tenures() -> QuerySet[Tenure]:
    return _tenures_with_people().filter(end_date__isnull=False).order_by(
        "-start_date", "office__display_order"
    )


def get_office_with_history(slug: str) -> Office | None:
    return (
        Office.objects.filter(slug=slug)
        .prefetch_related(Prefetch("tenures", queryset=_tenures_with_people(), to_attr="history"))
        .first()
    )


def get_leader(pk: int) -> Leader | None:
    return (
        Leader.objects.filter(pk=pk)
        .select_related("department")
        .prefetch_related(
            Prefetch("tenures", queryset=_tenures_with_people(), to_attr="all_tenures")
        )
        .first()
    )


def search_leaders(query: str) -> QuerySet[Leader]:
    """Leaders whose name matches, for site search."""
    return Leader.objects.filter(full_name__icontains=query).select_related("department")


def alumni_directory(query: str = "", department_slug: str = "", year: str = "") -> QuerySet[Alumnus]:
    """Published alumni filtered by optional query, department slug, or graduation year."""
    qs = Alumnus.objects.filter(is_published=True).select_related("department")
    if query:
        qs = qs.filter(
            Q(full_name__icontains=query)
            | Q(current_role__icontains=query)
            | Q(organization__icontains=query)
            | Q(former_office__icontains=query)
        )
    if department_slug:
        qs = qs.filter(department__slug=department_slug)
    if year.isdigit():
        qs = qs.filter(graduation_year=int(year))
    return qs


def alumni_years() -> list[int]:
    return list(
        Alumnus.objects.filter(is_published=True)
        .values_list("graduation_year", flat=True)
        .distinct()
        .order_by("-graduation_year")
    )
