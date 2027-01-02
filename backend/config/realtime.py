"""
Unified Server-Sent Events (SSE) real-time hub for the BASSA portal.

Every change bumps one number in the shared cache. Each server process looks at
that number about once a second, however many pages are open, and goes to the
database only when it has moved.
"""
import asyncio
import hashlib
import json
import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor

from asgiref.sync import sync_to_async
from django.core.cache import cache
from django.core.handlers.wsgi import WSGIRequest
from django.db import close_old_connections, transaction
from django.db.models import Count, Max, Q
from django.db.models.signals import post_delete, post_save
from django.http import StreamingHttpResponse
from django.views.decorators.http import require_GET

from accounts.activity import mark_seen
from accounts.follows import unread_people
from accounts.models import AdminInvitation, Follow, Notice
from blog.models import BlogPost
from content.workflow import ContentStatus
from elections.models import CandidateApplication, Election, ElectoralPosition, Vote
from faculty.models import Announcement
from feedback.models import FeedbackSubmission
from publications import services as pub_services
from publications.models import PublicationComment, PublicationLike, PublicPublication
from publications.serializers import PublicPublicationSerializer
from publications.social import live_counts_at
from publications.tagging import unread_mentions
from scams.models import SafetyReport
from showcase.models import CreativeProfile, ProjectRecommendation, StudentProject

logger = logging.getLogger(__name__)

REALTIME_SEQ_KEY = "bassa:rt:seq"
SEQ_LOOK_EVERY = 1.0
STREAM_SECONDS = 240
# Without news, look at the database again this often.
LOOK_AGAIN = 30.0
SAY_SOMETHING = 20.0  # or servers in between close a quiet stream

# Live pages share these few workers. A page that is only waiting holds neither a
# worker nor a database connection.
_workers = ThreadPoolExecutor(max_workers=8, thread_name_prefix="live")


async def work(function, *args):
    """Run something that needs the database, and give its connection straight back."""

    def run():
        try:
            return function(*args)
        finally:
            close_old_connections()

    return await asyncio.get_running_loop().run_in_executor(_workers, run)


async def newest_seq() -> int:
    """get_realtime_seq, without a worker when someone else has just looked."""
    seq, seen_at = _seen_seq
    return seq if time.monotonic() - seen_at < SEQ_LOOK_EVERY else await work(get_realtime_seq)


_realtime_condition = threading.Condition()
_signals_connected = False
_seen_seq = (0, float("-inf"))


def get_realtime_seq() -> int:
    """The latest change number, asked for once a second for all open pages together."""
    global _seen_seq
    seq, seen_at = _seen_seq
    now = time.monotonic()
    if now - seen_at >= SEQ_LOOK_EVERY:
        val = cache.get(REALTIME_SEQ_KEY)
        seq = val if isinstance(val, int) else 0
        _seen_seq = (seq, now)
    return seq


def notify_realtime() -> None:
    """Say that something changed, to every server process."""
    global _seen_seq
    try:
        cache.incr(REALTIME_SEQ_KEY)
    except ValueError:
        cache.set(REALTIME_SEQ_KEY, 1, timeout=None)
    except Exception:
        logger.debug("Could not increment realtime cache sequence", exc_info=True)

    _seen_seq = (0, float("-inf"))
    with _realtime_condition:
        _realtime_condition.notify_all()


def _on_model_change(**_kwargs) -> None:
    # After the change is stored, or a listener could wake up and still see the old data.
    transaction.on_commit(notify_realtime)


def ensure_realtime_signals() -> None:
    """Connect lightweight post_save/post_delete hooks once per process."""
    global _signals_connected
    if _signals_connected:
        return
    _signals_connected = True
    watched = (
        PublicPublication,
        PublicationLike,
        PublicationComment,
        Follow,
        AdminInvitation,
        Notice,
        BlogPost,
        FeedbackSubmission,
        SafetyReport,
        Announcement,
        Election,
        ElectoralPosition,
        CandidateApplication,
        Vote,
        StudentProject,
        ProjectRecommendation,
        CreativeProfile,
    )
    for model in watched:
        post_save.connect(_on_model_change, sender=model, weak=False)
        post_delete.connect(_on_model_change, sender=model, weak=False)


def _mark(rows) -> str:
    """A short mark for these rows. Python's own hash() differs between server processes."""
    return hashlib.sha256(repr(rows).encode()).hexdigest()[:16]


def _ts(val) -> str:
    return val.isoformat() if val is not None else ""


def _snapshot() -> dict:
    """Indexed fingerprint of current live content across all modules."""
    pubs = PublicPublication.objects.filter(is_published=True)
    # Only official posts are announced, so only they count as the latest notice.
    pub_id = pub_services.published_publications("OFFICIAL").aggregate(m=Max("id"))["m"] or 0
    pub_agg = pubs.aggregate(n=Count("id"), m=Max("id"), pinned=Count("id", filter=Q(is_pinned=True)), e=Max("edited_at"))
    pub_fp = f"{pub_agg['n']}:{pub_agg['m']}:{pub_agg['pinned']}:{_ts(pub_agg['e'])}"
    blog_agg = BlogPost.objects.filter(status=ContentStatus.PUBLISHED).aggregate(
        m=Max("updated_at"), p=Max("published_at")
    )
    blog_fp = f"{BlogPost.objects.filter(status=ContentStatus.PUBLISHED).count()}:{_ts(blog_agg['m'])}:{_ts(blog_agg['p'])}"

    voice_agg = FeedbackSubmission.objects.aggregate(m=Max("updated_at"), mid=Max("id"))
    voice_fp = f"{FeedbackSubmission.objects.count()}:{voice_agg['mid'] or 0}:{_ts(voice_agg['m'])}"

    safety_agg = SafetyReport.objects.aggregate(m=Max("updated_at"), mid=Max("id"))
    safety_fp = f"{SafetyReport.objects.count()}:{safety_agg['mid'] or 0}:{_ts(safety_agg['m'])}"

    ann_agg = Announcement.objects.filter(is_published=True).aggregate(m=Max("published_at"), mid=Max("id"))
    ann_fp = f"{Announcement.objects.filter(is_published=True).count()}:{ann_agg['mid'] or 0}:{_ts(ann_agg['m'])}"

    elec_rows = tuple(
        Election.objects.order_by("id").values_list("id", "voting_open", "nominations_open", "show_results")
    )
    cand_rows = tuple(
        CandidateApplication.objects.order_by("id").values_list("id", "payment_status", "screening_status")
    )
    election_fp = f"{Vote.objects.count()}:{len(cand_rows)}:{_mark(cand_rows)}:{_mark(elec_rows)}"

    proj_agg = StudentProject.objects.aggregate(m=Max("updated_at"))
    cre_rows = tuple(CreativeProfile.objects.order_by("id").values_list("id", "status"))
    showcase_fp = (
        f"{StudentProject.objects.count()}:{_ts(proj_agg['m'])}:"
        f"{ProjectRecommendation.objects.count()}:{len(cre_rows)}:{_mark(cre_rows)}"
    )

    return {
        "publication_id": pub_id,
        "publication": pub_fp,
        "blog": blog_fp,
        "voice": voice_fp,
        "safety": safety_fp,
        "announcement": ann_fp,
        "election": election_fp,
        "showcase": showcase_fp,
    }


def _snapshot_at(seq: int) -> dict:
    """_snapshot, worked out once per change instead of once per open page."""
    key = f"bassa:rt:snapshot:{seq}"
    snapshot = cache.get(key)
    if snapshot is None:
        snapshot = _snapshot()
        # Short, so a server that missed the change signal still catches up.
        cache.set(key, snapshot, 5)
    return snapshot


def _fetch_newer_publications(request, since_pub_id: int) -> list[tuple[int, str]]:
    newer_pubs = list(
        pub_services.published_publications("OFFICIAL").filter(id__gt=since_pub_id).order_by("id")[:10]
    )
    results = []
    for pub in newer_pubs:
        payload = PublicPublicationSerializer(pub, context={"request": request}).data
        results.append((pub.id, json.dumps(payload, default=str)))
    return results


def _step_through(events):
    """
    Hand out an async stream one event at a time to a WSGI server.

    "manage.py runserver" is WSGI. Given the async stream itself, Django would
    collect all 25 seconds of it before sending anything, so nothing was live.
    """
    # Not the Windows default loop, which fails when started and stopped for every event.
    loop = asyncio.SelectorEventLoop()
    try:
        while True:
            try:
                yield loop.run_until_complete(anext(events))
            except StopAsyncIteration:
                return
    finally:
        loop.run_until_complete(events.aclose())
        loop.close()


def _social_event(posts: list[dict]) -> str:
    """Public numbers only: the same event goes to everyone, signed in or not."""
    return f"event: social\ndata: {json.dumps({'posts': posts})}\n\n"


@require_GET
async def realtime_stream(request):
    """
    Non-blocking ASGI SSE stream pushing live events across all portal modules.
    Pass ?once=1 for deterministic non-blocking test checks.
    """
    ensure_realtime_signals()
    try:
        since_pub_id = max(0, int(request.GET.get("since_pub_id", "0")))
    except ValueError:
        since_pub_id = 0
    once = request.GET.get("once") == "1"

    if once:
        chunks = [b"retry: 2500\n\n"]
        baseline = await sync_to_async(_snapshot)()
        chunks.append(
            f"event: ready\ndata: {json.dumps({'latest_pub_id': baseline['publication_id']})}\n\n".encode("utf-8")
        )
        social = await sync_to_async(live_counts_at)(await sync_to_async(get_realtime_seq)())
        chunks.append(_social_event(list(social.values())).encode("utf-8"))
        newer_pubs = await sync_to_async(_fetch_newer_publications)(request, since_pub_id)
        for pub_id, serialized in newer_pubs:
            chunks.append(f"id: pub-{pub_id}\nevent: publication\ndata: {serialized}\n\n".encode("utf-8"))
        response = StreamingHttpResponse(iter(chunks), content_type="text/event-stream")
        response["Cache-Control"] = "no-cache"
        response["X-Accel-Buffering"] = "no"
        return response

    async def event_stream():
        nonlocal since_pub_id
        user = getattr(request, "user", None)
        await work(mark_seen, user)
        next_mark = time.monotonic() + 60.0
        next_ping = time.monotonic() + SAY_SOMETHING
        yield "retry: 2500\n\n"
        last_seq = await newest_seq()
        baseline = dict(await work(_snapshot_at, last_seq))
        if since_pub_id == 0 and not once:
            since_pub_id = baseline["publication_id"]
        yield f"event: ready\ndata: {json.dumps({'latest_pub_id': baseline['publication_id']})}\n\n"

        # All numbers on connecting, so nothing is missed between two connections.
        social = await work(live_counts_at, last_seq)
        yield _social_event(list(social.values()))

        # Only this person's own counts, on their own connection.
        def count_unread() -> dict:
            return {"unread": unread_mentions(user), "people": unread_people(user)}

        signed_in = await work(lambda: bool(user and user.is_authenticated))
        unread = await work(count_unread) if signed_in else {"unread": 0, "people": 0}
        yield f"event: mentions\ndata: {json.dumps(unread)}\n\n"

        deadline = time.monotonic() + STREAM_SECONDS
        next_fallback = time.monotonic() + LOOK_AGAIN
        due = True
        while True:
            # Read before the data, so a change made in between is caught next time round.
            current_seq = await newest_seq()
            now = time.monotonic()
            due = due or current_seq != last_seq or now >= next_fallback
            newer_pubs = await work(_fetch_newer_publications, request, since_pub_id) if due else []
            for pub_id, serialized in newer_pubs:
                since_pub_id = pub_id
                yield f"id: pub-{pub_id}\nevent: publication\ndata: {serialized}\n\n"

            if due:
                due = False
                last_seq = current_seq
                next_fallback = now + LOOK_AGAIN
                current = await work(_snapshot_at, current_seq)
                for topic in ("publication", "blog", "voice", "safety", "announcement", "election", "showcase"):
                    if current[topic] != baseline[topic]:
                        baseline[topic] = current[topic]
                        yield f"event: update\ndata: {json.dumps({'topic': topic, 'ts': int(time.time() * 1000)})}\n\n"

                latest_social = await work(live_counts_at, current_seq)
                changed = [post for pk, post in latest_social.items() if social.get(pk) != post]
                social = latest_social
                if changed:
                    yield _social_event(changed)

                latest_unread = await work(count_unread) if signed_in else unread
                if latest_unread != unread:
                    unread = latest_unread
                    yield f"event: mentions\ndata: {json.dumps(unread)}\n\n"

            if now >= next_mark:
                next_mark = now + 60.0
                await work(mark_seen, user)
            if now >= next_ping:
                next_ping = now + SAY_SOMETHING
                yield ": still here\n\n"

            if once or now >= deadline:
                break

            await asyncio.sleep(1.2)

    events = event_stream()
    if isinstance(request, WSGIRequest):
        events = _step_through(events)
    response = StreamingHttpResponse(events, content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response
