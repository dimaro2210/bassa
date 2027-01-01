"""
The first screen of each admin area.

Every dashboard has the same five parts, so the page can draw any of them:
main (one big number), tiles (four numbers), chart (two counts for each of the
last eight weeks), progress (part of a whole), side (a short list) and table.
`section` names the page of the area that a part opens.
"""
from datetime import timedelta

from django.db.models import Count, Q
from django.db.models.functions import TruncWeek
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import StudentRecord
from accounts.roles import admin_accounts
from audit.models import AuditLog
from blog.models import BlogPost
from elections.models import CandidateApplication, Election, Vote
from faculty.models import Announcement
from feedback.models import OPEN_STATUSES as VOICE_OPEN
from feedback.models import FeedbackSubmission
from guides.models import Guide
from privacy.models import RemovalRequest, RequestStatus
from publications.models import PublicationComment, PublicationLike, PublicPublication
from scams.models import SafetyReport, SafetyStatus
from showcase.models import CreativeProfile, StudentProject, SubmissionStatus

from .permissions import IsSuperAdmin, require_branch
from .views_admins import BRANCH_DEFAULT_TITLES, _primary_branch_code
from .views_students import _students, student_totals

WEEKS = 8
SAFETY_OPEN = (SafetyStatus.RECEIVED, SafetyStatus.UNDER_REVIEW)


def _week_start(moment=None):
    day = timezone.localtime(moment or timezone.now()).replace(hour=0, minute=0, second=0, microsecond=0)
    return day - timedelta(days=day.weekday())


def _chart(title: str, subtitle: str, *series) -> dict:
    """`series` are (name, queryset, date field). A week starts on Monday."""
    # From local dates, so a clock change cannot shift a week.
    this_week = _week_start().date()
    weeks = [this_week - timedelta(weeks=n) for n in range(WEEKS - 1, -1, -1)]
    since = _week_start() - timedelta(weeks=WEEKS - 1)
    out = []
    for name, rows, field in series:
        counts = {
            timezone.localtime(row["week"]).date(): row["n"]
            for row in rows.filter(**{f"{field}__gte": since})
            .order_by()
            .annotate(week=TruncWeek(field))
            .values("week")
            .annotate(n=Count("pk"))
        }
        out.append({"name": name, "values": [counts.get(week, 0) for week in weeks]})
    return {"title": title, "subtitle": subtitle, "weeks": [week.isoformat() for week in weeks], "series": out}


def _since_monday(rows, field: str) -> int:
    return rows.filter(**{f"{field}__gte": _week_start()}).count()


@api_view(["GET"])
@permission_classes([IsSuperAdmin])
def super_dashboard(request):
    students = _students()
    totals = student_totals()
    reports = SafetyReport.objects.filter(status__in=SAFETY_OPEN)
    urgent = reports.filter(urgency="URGENT").count()
    posts = PublicPublication.objects.filter(is_published=True)
    admins = admin_accounts().select_related("admin_meta").prefetch_related("groups").order_by("-last_login")
    logs = AuditLog.objects.select_related("actor").order_by("-created_at")[:50]
    showcase = (
        StudentProject.objects.filter(status=SubmissionStatus.PENDING).count()
        + CreativeProfile.objects.filter(status=SubmissionStatus.PENDING).count()
    )
    return Response(
        {
            "main": {
                "label": "Student accounts",
                "value": totals["total"],
                "note": f"{totals['new_this_week']} joined in the last 7 days",
                "parts": [
                    {"label": "Online now", "value": totals["online_now"], "section": "students", "filter": "online"},
                    {"label": "Active today", "value": totals["active_today"], "section": "students"},
                    {"label": "Suspended", "value": totals["suspended"], "section": "students", "filter": "suspended"},
                ],
            },
            "tiles": [
                {"label": "Safety reports open", "value": reports.count(), "note": f"{urgent} urgent", "area": "alert", "section": "reports"},
                {"label": "Student Voice open", "value": FeedbackSubmission.objects.filter(status__in=VOICE_OPEN).count(),
                 "note": "Waiting for a reply", "area": "alert", "section": "voice"},
                {"label": "To approve", "value": showcase, "note": "Apps and creatives", "area": "creative", "section": "showcase"},
                {"label": "To screen", "value": CandidateApplication.objects.filter(screening_status="PENDING").count(),
                 "note": "Election candidates", "area": "electoral", "section": "candidates"},
            ],
            "chart": _chart(
                "Students and posts", "New each week, last 8 weeks",
                ("New students", students, "date_joined"), ("New posts", posts, "published_at"),
            ),
            "progress": {
                "label": "Emails verified",
                "value": totals["total"] - totals["email_not_verified"],
                "total": totals["total"],
                "section": "students",
            },
            "side": {
                "title": "Admins",
                "section": "admins",
                "items": [
                    {
                        "title": a.get_full_name() or a.email,
                        "note": "Technical team" if a.is_superuser else BRANCH_DEFAULT_TITLES[_primary_branch_code(a)],
                        "status": {"label": "Active", "tone": "good"} if a.is_active else {"label": "Suspended", "tone": "bad"},
                    }
                    for a in admins[:4]
                ],
                "empty": "No admins yet.",
            },
            "table": {
                "title": "Recent activity",
                "section": "activity",
                "columns": ["Who", "What they did", "When"],
                "rows": [
                    {
                        "id": log.pk,
                        "cells": [(log.actor.get_full_name() or log.actor.email) if log.actor else "System"],
                        "action": log.action,
                        "object_type": log.object_type,
                        "date": log.created_at,
                    }
                    for log in logs
                ],
                "empty": "Nothing has happened yet.",
            },
            "privacy_requests": RemovalRequest.objects.filter(
                status__in=(RequestStatus.RECEIVED, RequestStatus.IN_PROGRESS)
            ).count(),
        }
    )


@api_view(["GET"])
@permission_classes([require_branch("creative")])
def creative_dashboard(request):
    posts = PublicPublication.objects.all()
    live = posts.filter(is_published=True)
    comments = PublicationComment.objects.all()
    projects = StudentProject.objects.filter(status=SubmissionStatus.PENDING)
    creatives = CreativeProfile.objects.filter(status=SubmissionStatus.PENDING)
    blog = BlogPost.objects.all()
    waiting = sorted(
        [(p.created_at, p.title, f"App by {p.builder_name}") for p in projects.order_by("-created_at")[:4]]
        + [(c.created_at, c.full_name, c.get_craft_display()) for c in creatives.order_by("-created_at")[:4]],
        reverse=True,
    )[:4]
    recent = live.order_by("-published_at").annotate(
        like_n=Count("likes", distinct=True), comment_n=Count("comments", distinct=True)
    )[:50]
    return Response(
        {
            "main": {
                "label": "Posts in the feed",
                "value": live.count(),
                "note": f"{_since_monday(live, 'published_at')} posted this week",
                "parts": [
                    {"label": "Likes", "value": PublicationLike.objects.count(), "section": "feed"},
                    {"label": "Comments", "value": comments.count(), "section": "feed"},
                    {"label": "Hidden posts", "value": posts.filter(is_published=False).count(), "section": "feed", "filter": "hidden"},
                ],
            },
            "tiles": [
                {"label": "To approve", "value": projects.count() + creatives.count(), "note": "Apps and creatives", "section": "showcase"},
                {"label": "Blog posts", "value": blog.count(), "note": f"{blog.filter(status='PUBLISHED').count()} published", "section": "blog"},
                {"label": "Announcements", "value": Announcement.objects.filter(is_published=True).count(), "note": "On the home page", "section": "announcements"},
                {"label": "Guides", "value": Guide.objects.count(), "note": f"{Guide.objects.filter(status='PUBLISHED').count()} published", "section": "guides"},
            ],
            "chart": _chart(
                "Posts and comments", "Each week, last 8 weeks",
                ("Posts", live, "published_at"), ("Comments", comments, "created_at"),
            ),
            "progress": {
                "label": "Posts written by students",
                "value": live.filter(publisher_type__in=("STUDENT", "BRAND")).count(),
                "total": live.count(),
                "section": "feed",
            },
            "side": {
                "title": "Waiting for approval",
                "section": "showcase",
                "items": [{"title": title, "note": note, "status": {"label": "Waiting", "tone": "wait"}} for _, title, note in waiting],
                "empty": "Nothing is waiting.",
            },
            "table": {
                "title": "Latest posts",
                "section": "feed",
                "columns": ["Post", "By", "Likes", "Comments", "Posted"],
                "rows": [
                    {"id": p.pk, "cells": [p.title, p.publisher_name, p.like_n, p.comment_n], "date": p.published_at}
                    for p in recent
                ],
                "empty": "No posts yet.",
            },
        }
    )


@api_view(["GET"])
@permission_classes([require_branch("alert")])
def alert_dashboard(request):
    """Codes, kinds and dates only. What a report says stays on its own page."""
    now = timezone.now()
    reports = SafetyReport.objects.all()
    open_reports = reports.filter(status__in=SAFETY_OPEN)
    voice = FeedbackSubmission.objects.all()
    open_voice = voice.filter(status__in=VOICE_OPEN)
    urgent = open_reports.filter(urgency="URGENT")
    answered = reports.exclude(status__in=SAFETY_OPEN).count() + voice.exclude(status__in=VOICE_OPEN).count()

    def tone(status):
        return "wait" if status in ("RECEIVED", "UNDER_REVIEW") else "good"

    cases = [
        {
            "id": f"r{r.pk}",
            "cells": [r.tracking_id, "Safety report", r.get_category_display()],
            "status": {"label": "Urgent", "tone": "bad"} if r.urgency == "URGENT" and r.status in SAFETY_OPEN
            else {"label": r.get_status_display(), "tone": tone(r.status)},
            "date": r.created_at,
            "section": "reports",
        }
        for r in reports.order_by("-created_at")[:50]
    ] + [
        {
            "id": f"v{v.pk}",
            "cells": [v.tracking_id, "Student Voice", v.get_category_display()],
            "status": {"label": "Overdue", "tone": "bad"} if v.is_overdue else {"label": v.get_status_display(), "tone": tone(v.status)},
            "date": v.created_at,
            "section": "voice",
        }
        for v in voice.order_by("-created_at")[:50]
    ]
    cases.sort(key=lambda case: case["date"], reverse=True)
    return Response(
        {
            "main": {
                "label": "Safety reports open",
                "value": open_reports.count(),
                "note": f"{_since_monday(reports, 'created_at')} received this week",
                "parts": [
                    {"label": "Received", "value": reports.filter(status=SafetyStatus.RECEIVED).count(), "section": "reports"},
                    {"label": "Under review", "value": reports.filter(status=SafetyStatus.UNDER_REVIEW).count(), "section": "reports"},
                    {"label": "Action taken", "value": reports.filter(status=SafetyStatus.ACTION_TAKEN).count(), "section": "reports"},
                ],
            },
            "tiles": [
                {"label": "Urgent", "value": urgent.count(), "note": "Someone may be in danger", "section": "reports"},
                {"label": "Student Voice open", "value": open_voice.count(), "note": "Waiting for a reply", "section": "voice"},
                {"label": "Overdue replies", "value": open_voice.filter(response_due_by__lt=now).count(), "note": "Past the promised time", "section": "voice"},
                {"label": "All cases", "value": reports.count() + voice.count(), "note": "Since the site began", "section": "reports"},
            ],
            "chart": _chart(
                "Safety reports", "Each week, last 8 weeks",
                ("Received", reports, "created_at"), ("Answered", reports.filter(responded_at__isnull=False), "responded_at"),
            ),
            "progress": {"label": "Cases answered", "value": answered, "total": reports.count() + voice.count(), "section": "reports"},
            "side": {
                "title": "Urgent now",
                "section": "reports",
                "items": [
                    {"title": r.tracking_id, "note": r.get_category_display(), "status": {"label": "Urgent", "tone": "bad"}}
                    for r in urgent.order_by("created_at")[:4]
                ],
                "empty": "No urgent reports.",
            },
            "table": {
                "title": "Latest cases",
                "section": "reports",
                "columns": ["Code", "Type", "About", "Status", "Received"],
                "rows": cases[:50],
                "empty": "No reports or messages yet.",
            },
        }
    )


@api_view(["GET"])
@permission_classes([require_branch("electoral")])
def electoral_dashboard(request):
    """Turnout as one total. Nothing here, or anywhere, says who voted for whom."""
    candidates = CandidateApplication.objects.all()
    status = candidates.aggregate(
        total=Count("pk"),
        pending=Count("pk", filter=Q(screening_status="PENDING")),
        approved=Count("pk", filter=Q(screening_status="APPROVED")),
        rejected=Count("pk", filter=Q(screening_status="REJECTED")),
        paid=Count("pk", filter=Q(payment_status="PAID")),
        unpaid=Count("pk", filter=Q(payment_status="PENDING")),
    )
    elections = list(Election.objects.all())
    live = [e for e in elections if e.voting_open]
    current = (live or elections or [None])[0]
    voters = Vote.objects.filter(position__election=current).values("voter").distinct().count() if current else 0
    eligible = StudentRecord.objects.count()

    def stage(e):
        if e.voting_open:
            return {"label": "Voting open", "tone": "good"}
        if e.nominations_open:
            return {"label": "Nominations open", "tone": "wait"}
        return {"label": "Results public" if e.show_results else "Closed", "tone": "off"}

    tones = {"PENDING": "wait", "APPROVED": "good", "REJECTED": "bad"}
    return Response(
        {
            "main": {
                "label": "Candidates",
                "value": status["total"],
                "note": f"{_since_monday(candidates, 'created_at')} applied this week",
                "parts": [
                    {"label": "To screen", "value": status["pending"], "section": "candidates"},
                    {"label": "Approved", "value": status["approved"], "section": "candidates"},
                    {"label": "Rejected", "value": status["rejected"], "section": "candidates"},
                ],
            },
            "tiles": [
                {"label": "Voting open now", "value": len(live), "note": "Elections", "section": "elections"},
                {"label": "Elections", "value": len(elections), "note": "In total", "section": "elections"},
                {"label": "Forms paid", "value": status["paid"], "note": f"{status['unpaid']} to verify", "section": "candidates"},
                {"label": "Student list", "value": eligible, "note": "Students who can vote", "section": "students"},
            ],
            "chart": _chart(
                "Candidates", "Each week, last 8 weeks",
                ("Applied", candidates, "created_at"), ("Screened", candidates.filter(screened_at__isnull=False), "screened_at"),
            ),
            "progress": {
                "label": f"Turnout: {current.title}" if current else "Turnout",
                "value": voters,
                "total": eligible,
                "section": "elections",
            },
            "side": {
                "title": "Elections",
                "section": "elections",
                "items": [{"title": e.title, "note": e.session_label, "status": stage(e)} for e in elections[:4]],
                "empty": "No elections yet.",
            },
            "table": {
                "title": "Latest candidates",
                "section": "candidates",
                "columns": ["Name", "Office", "Payment", "Status", "Applied"],
                "rows": [
                    {
                        "id": c.pk,
                        "cells": [c.full_name, c.position.title, c.get_payment_status_display()],
                        "status": {"label": c.get_screening_status_display(), "tone": tones[c.screening_status]},
                        "date": c.created_at,
                    }
                    for c in candidates.select_related("position").order_by("-created_at")[:50]
                ],
                "empty": "No candidates yet.",
            },
        }
    )
