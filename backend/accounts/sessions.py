"""Session management helpers (e.g., immediate revocation on suspension or password reset)."""
from django.contrib.sessions.models import Session
from django.utils import timezone


def revoke_user_sessions(user_id: int | str, keep: str | None = None) -> int:
    """Sign user_id out everywhere, except in the session `keep`."""
    target = str(user_id)
    to_delete: list[str] = []
    for session in Session.objects.filter(expire_date__gte=timezone.now()).iterator():
        try:
            decoded = session.get_decoded()
        except Exception:
            continue
        if str(decoded.get("_auth_user_id", "")) == target and session.session_key != keep:
            to_delete.append(session.session_key)
    if not to_delete:
        return 0
    deleted, _ = Session.objects.filter(session_key__in=to_delete).delete()
    return deleted
