"""One person's page for the Super admin: who they are, what they did in public, and what admins did about them."""
import logging

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import AccountMark, Follow
from accounts.notices import tell
from audit.models import AuditLog, record
from mailer.service import send
from publications.models import PublicationComment, PublicationLike, PublicationView, PublicPublication
from support.models import AccountReport

from .permissions import IsSuperAdmin
from .views_students import _row, _students, _with_counts

logger = logging.getLogger(__name__)
Kind = AccountMark.Kind
EACH = 50
# What an audit row about an account means, in plain words.
AUDIT = {
    "STUDENT_SUSPENDED": "Account suspended",
    "STUDENT_REINSTATED": "Account opened again",
    "PASSKEY_ADDED": "Turned on fingerprint or face login",
    "PASSKEY_REMOVED": "Removed a fingerprint or face login",
    "PASSWORD_RESET_COMPLETED": "Reset their password",
    "LOGIN_LOCKED": "Login locked after many wrong passwords",
}


def _name(user) -> str:
    return (user.get_full_name() or "Technical team") if user else ""


def _timeline(person) -> list[dict]:
    def line(at, kind, title, text="", slug="", by=""):
        return {"at": at, "kind": kind, "title": title, "text": text[:400], "slug": slug, "by": by}

    rows = [line(person.date_joined, "JOINED", "Joined")]
    for post in PublicPublication.objects.filter(uploaded_by=person).order_by("-published_at")[:EACH]:
        what = {"VIDEO": "a video", "IMAGE": "photos"}.get(post.media_kind, "words")
        rows.append(line(post.published_at, "POST", f"Posted {what}{'' if post.is_published else ' (hidden)'}", post.summary or post.title, post.slug))
    for comment in PublicationComment.objects.filter(author=person).select_related("publication")[:EACH]:
        rows.append(line(comment.created_at, "COMMENT", f"Commented on “{comment.publication.title}”", comment.body, comment.publication.slug))
    for report in AccountReport.objects.filter(person=person).select_related("handled_by").order_by("-id")[:EACH]:
        rows.append(line(report.created_at, "REPORTED", f"Was reported: {report.get_reason_display()} ({report.get_status_display()})", report.details))
    for mark in AccountMark.objects.filter(person=person).select_related("by")[:EACH]:
        rows.append(line(mark.created_at, mark.kind, mark.get_kind_display(), mark.text, by=_name(mark.by)))
    for row in AuditLog.objects.filter(object_type="User", object_id=str(person.pk), action__in=AUDIT).select_related("actor")[:EACH]:
        rows.append(line(row.created_at, "ACCOUNT", AUDIT[row.action], by=_name(row.actor) if row.actor_id != person.pk else ""))
    return sorted(rows, key=lambda r: r["at"], reverse=True)


def account(request, person) -> dict:
    profile = getattr(person, "profile", None)
    theirs = PublicPublication.objects.filter(uploaded_by=person)
    marks = AccountMark.objects.filter(person=person)
    flag = marks.filter(kind=Kind.FLAG, cleared_at=None).first()
    return {
        **_row(person),
        "handle": profile.handle if profile else None,
        "avatar_url": request.build_absolute_uri(profile.avatar.url) if profile and profile.avatar else None,
        "bio": profile.bio if profile else "",
        "phone": profile.phone if profile else "",
        "whatsapp": profile.whatsapp if profile else "",
        "flag": {"text": flag.text, "by": _name(flag.by), "at": flag.created_at} if flag else None,
        "numbers": {
            "Posts": person.post_count,
            "Comments": person.comment_count,
            "Likes received": PublicationLike.objects.filter(publication__in=theirs).count(),
            "Views": PublicationView.objects.filter(publication__in=theirs).count(),
            "Followers": Follow.objects.filter(followed=person).count(),
            "Following": Follow.objects.filter(follower=person).count(),
            "Warnings": marks.filter(kind=Kind.WARNING).count(),
            "Times reported": AccountReport.objects.filter(person=person).count(),
        },
        "timeline": _timeline(person),
    }


@api_view(["POST"])
@permission_classes([IsSuperAdmin])
def account_action(request, pk: int):
    """{"action": "flag" | "unflag" | "warn" | "note" | "message" | "email", "text": "...", "subject": "..."}"""
    SessionAuthentication().enforce_csrf(request)
    person = get_object_or_404(_students(), pk=pk)
    action = request.data.get("action")
    text = str(request.data.get("text", "")).strip()
    subject = " ".join(str(request.data.get("subject", "")).split())[:120]
    kinds = {"flag": Kind.FLAG, "warn": Kind.WARNING, "note": Kind.NOTE, "message": Kind.MESSAGE, "email": Kind.EMAIL}

    if action == "unflag":
        AccountMark.objects.filter(person=person, kind=Kind.FLAG, cleared_at=None).update(cleared_at=timezone.now())
    elif action not in kinds:
        return Response({"detail": "Choose what to do."}, status=status.HTTP_400_BAD_REQUEST)
    else:
        most = 3000 if action == "email" else 400
        if len(text) < 3:
            return Response({"detail": "Write a few words."}, status=status.HTTP_400_BAD_REQUEST)
        if len(text) > most:
            return Response({"detail": f"Use up to {most} letters."}, status=status.HTTP_400_BAD_REQUEST)
        if action == "email":
            if len(subject) < 3:
                return Response({"detail": "Write a subject."}, status=status.HTTP_400_BAD_REQUEST)
            try:
                send("from_admin", person.email, subject=subject, name=person.first_name or "there", message=text)
            except Exception:
                logger.exception("Could not send an admin's email")
                return Response({"detail": "The email could not be sent. Check Connections, or try again later."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if action == "flag":
            AccountMark.objects.filter(person=person, kind=Kind.FLAG, cleared_at=None).update(cleared_at=timezone.now())
        AccountMark.objects.create(person=person, kind=kinds[action], text=f"{subject}\n{text}" if action == "email" else text, by=request.user)
        if action == "warn":
            tell(person, "WARNING", f"A warning from BASSA: {text}", "/help")
        elif action == "message":
            tell(person, "MESSAGE", f"BASSA: {text}", "/help")
    record(request.user, f"ACCOUNT_{action.upper()}", person)
    return Response(account(request, _with_counts(_students()).get(pk=pk)))
