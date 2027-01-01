"""Checking who is a BASSA member. For Super admins and Electoral admins, who hold the student list."""
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.membership import approve_listed, decide, list_says
from accounts.models import Membership, StudentRecord

from .permissions import require_branch

Status = Membership.Status
PAGE_SIZE = 25
SHOW = {
    "waiting": (Status.PENDING,),
    "verified": (Status.VERIFIED,),
    "alumni": (Status.ALUMNI,),
    "refused": (Status.REJECTED,),
    "guests": (Status.UNVERIFIED,),
}
DECISIONS = {"approve": Status.VERIFIED, "alumni": Status.ALUMNI, "refuse": Status.REJECTED}


def _row(membership) -> dict:
    user = membership.user
    student = getattr(user, "student_profile", None)
    waiting = membership.status == Status.PENDING
    return {
        "id": membership.pk,
        "name": user.get_full_name() or "No name",
        "email": user.email,
        "matric_number": membership.claimed_matric,
        "department": student.department.name if student and student.department else "",
        "level": student.level if student else "",
        "status": membership.status,
        "status_label": membership.get_status_display(),
        "method": membership.get_method_display() if membership.method else "",
        "reason": membership.reason,
        "requested_at": membership.requested_at,
        "decided_at": membership.decided_at,
        "decided_by": membership.decided_by.get_full_name() if membership.decided_by else "",
        "list_says": list_says(membership.claimed_matric, user.email, user.get_full_name()) if waiting else "",
    }


@api_view(["GET"])
@permission_classes([require_branch("electoral")])
def members(request):
    """?show= waiting, verified, alumni, refused or guests, ?q=, ?page="""
    show = request.query_params.get("show", "waiting")
    rows = Membership.objects.filter(status__in=SHOW.get(show, SHOW["waiting"]))
    for word in request.query_params.get("q", "").split():
        rows = rows.filter(
            Q(user__first_name__icontains=word) | Q(user__last_name__icontains=word)
            | Q(user__email__icontains=word) | Q(claimed_matric__icontains=word)
        )
    try:
        page = max(1, int(request.query_params.get("page", "1")))
    except ValueError:
        page = 1
    # Those waiting longest come first; otherwise the latest decision.
    order = ("requested_at", "pk") if show == "waiting" else ("-decided_at", "-pk")
    found = list(
        rows.select_related("user__student_profile__department", "decided_by").order_by(*order)[
            (page - 1) * PAGE_SIZE : page * PAGE_SIZE + 1
        ]
    )
    counts = dict(Membership.objects.values_list("status").annotate(n=Count("pk")))
    return Response(
        {
            "counts": {name: sum(counts.get(s, 0) for s in statuses) for name, statuses in SHOW.items()},
            "list_size": StudentRecord.objects.count(),
            "results": [_row(m) for m in found[:PAGE_SIZE]],
            "has_more": len(found) > PAGE_SIZE,
        }
    )


@api_view(["POST"])
@permission_classes([require_branch("electoral")])
def decide_member(request, pk: int):
    """{"decision": "approve" | "alumni" | "refuse", "reason": "..."}"""
    membership = get_object_or_404(Membership.objects.select_related("user"), pk=pk)
    if membership.user_id == request.user.pk:
        return Response({"detail": "Another admin must check your own membership."}, status=status.HTTP_403_FORBIDDEN)
    decision = DECISIONS.get(request.data.get("decision"))
    reason = str(request.data.get("reason", "")).strip()[:300]
    if decision is None:
        return Response({"detail": "Choose approve, alumni or refuse."}, status=status.HTTP_400_BAD_REQUEST)
    if decision == Status.REJECTED and len(reason) < 3:
        return Response({"detail": "Say why, so they know what to fix."}, status=status.HTTP_400_BAD_REQUEST)
    if membership.status in (Status.UNVERIFIED, Status.REJECTED):
        return Response({"detail": "They have not asked to be verified."}, status=status.HTTP_400_BAD_REQUEST)
    decide(membership, decision, by=request.user, reason=reason if decision == Status.REJECTED else "")
    return Response(_row(membership))


@api_view(["POST"])
@permission_classes([require_branch("electoral")])
def approve_everyone_listed(request):
    return Response({"approved": approve_listed(request.user)})
