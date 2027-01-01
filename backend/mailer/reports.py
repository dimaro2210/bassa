"""The emails that go out on a timer. Run by: python manage.py send_scheduled_emails"""
import logging
from datetime import date, datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Count
from django.utils import timezone

from accounts.models import StudentProfile
from control.views_students import _students
from accounts.roles import CREATIVE_ADMIN, ELECTORAL_ADMIN, active_admins, admin_accounts
from audit.models import AuditLog
from elections.models import CandidateApplication
from faculty.models import Semester
from feedback.models import FeedbackSubmission
from feedback.services import notify_overdue
from guides.services import notify_stale_owners
from publications.models import OFFICIAL_TYPES, PublicationComment, PublicationLike, PublicPublication
from scams.models import SafetyReport
from showcase.models import CreativeProfile, StudentProject, SubmissionStatus

from .models import SentOnce
from .service import send

logger = logging.getLogger(__name__)
MAX_LINES = 15


def _once(key: str, job) -> bool:
    """Do the job unless it is done already. A failed email is tried again on the next run."""
    try:
        with transaction.atomic():
            SentOnce.objects.create(key=key)
            return bool(job())
    except IntegrityError:
        return False
    except Exception:
        logger.exception("Scheduled email %s failed", key)
        return False


def _emails(*groups):
    return active_admins(*groups).exclude(email="").values_list("email", flat=True)


def _between(first: date, last: date):
    zone = timezone.get_current_timezone()
    return timezone.make_aware(datetime.combine(first, time.min), zone), timezone.make_aware(
        datetime.combine(last + timedelta(days=1), time.min), zone
    )


def _dates(first: date, last: date) -> str:
    return f"{first.day} {first:%B} to {last.day} {last:%B %Y}" if first.year == last.year else f"{first.day} {first:%B %Y} to {last.day} {last:%B %Y}"


def send_report(title: str, first: date, last: date) -> int:
    """Totals only: no names of students, and nothing from reports or votes."""
    start, end = _between(first, last)

    def within(model, field, **extra):
        return model.objects.filter(**{f"{field}__gte": start, f"{field}__lt": end}, **extra).count()

    def n(value, label, change=""):
        return {"value": f"{value:,}", "label": label, "change": change}

    students = StudentProfile.objects.filter(user__in=_students())
    official = within(PublicPublication, "published_at", publisher_type__in=OFFICIAL_TYPES)
    numbers = [
        [n(students.count(), "Student accounts"),
         n(students.filter(user__date_joined__gte=start, user__date_joined__lt=end).count(), "New students")],
        [n(students.filter(user__activity__last_seen__gte=start).count(), "Active students"),
         n(within(PublicPublication, "published_at"), "Posts", f"{official} official")],
        [n(within(PublicationComment, "created_at"), "Comments"), n(within(PublicationLike, "created_at"), "Likes")],
        [n(within(SafetyReport, "created_at"), "Safety reports"), n(within(FeedbackSubmission, "created_at"), "Student Voice messages")],
    ]
    actors = (
        AuditLog.objects.filter(created_at__gte=start, created_at__lt=end, actor__in=admin_accounts())
        .values("actor").annotate(n=Count("pk")).order_by("-n")[:8]
    )
    people = get_user_model().objects.in_bulk([row["actor"] for row in actors])
    activity = [
        f"{people[row['actor']].get_full_name() or people[row['actor']].email}: {row['n']} action{'' if row['n'] == 1 else 's'}"
        for row in actors
    ]
    return send("report", *_emails(), title=title, period=_dates(first, last), numbers=numbers, activity=activity)


def send_approvals() -> int:
    waiting = {"status": SubmissionStatus.PENDING}
    items = [
        {"title": p.title, "kind": "App", "by": p.builder_name}
        for p in StudentProject.objects.filter(**waiting).order_by("created_at")[:MAX_LINES]
    ] + [
        {"title": c.brand_name or c.full_name, "kind": f"{c.get_craft_display()} profile", "by": c.full_name}
        for c in CreativeProfile.objects.filter(**waiting).order_by("created_at")[:MAX_LINES]
    ]
    return send("approvals", *_emails(CREATIVE_ADMIN), items=items[:MAX_LINES]) if items else 0


def send_candidates() -> int:
    rows = (
        CandidateApplication.objects.filter(screening_status="PENDING")
        .select_related("position__election").order_by("created_at")[:MAX_LINES]
    )
    items = [
        {"name": c.full_name, "office": c.position.title,
         "todo": "Screen application" if c.payment_status == "PAID" else "Verify payment"}
        for c in rows
    ]
    if not items:
        return 0
    return send("candidates", *_emails(ELECTORAL_ADMIN), election=rows[0].position.election.title, items=items)


def run(today: date | None = None) -> list[str]:
    """Everything due today. Safe to run more than once a day."""
    today = today or timezone.localdate()
    done = []
    for name, job in (("late replies", notify_overdue), ("guides to re-check", notify_stale_owners)):
        try:
            if job():
                done.append(name)
        except Exception:
            logger.exception("Scheduled email failed: %s", name)
    if _once(f"approvals:{today}", send_approvals):
        done.append("approvals")
    if _once(f"candidates:{today}", send_candidates):
        done.append("candidates")

    # Last Monday to Sunday. Any day of this week will do, in case Monday's run was missed.
    monday = today - timedelta(days=today.weekday() + 7)
    if _once(f"week:{monday}", lambda: send_report("Your week on BASSA", monday, monday + timedelta(days=6))):
        done.append("weekly report")
    for term in Semester.objects.filter(end_date__lt=today, end_date__gte=today - timedelta(days=14)):
        if _once(f"semester:{term.pk}:{term.end_date}", lambda: send_report(term.name, term.start_date, term.end_date)):
            done.append("semester report")
    return done
