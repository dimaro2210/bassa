"""The shared cache, and ready-made answers for information that rarely changes."""
import functools
import hashlib
import logging
import secrets
import time

from django.conf import settings
from django.core.cache import cache
from django.core.cache.backends.base import BaseCache
from django.core.cache.backends.locmem import LocMemCache
from django.core.cache.backends.redis import RedisCache
from django.db import transaction
from django.db.models.signals import m2m_changed, post_delete, post_save
from redis.exceptions import RedisError
from rest_framework.response import Response

from accounts.access import can_see_contacts

logger = logging.getLogger(__name__)

RETRY_AFTER = 10


class SafeRedisCache(BaseCache):
    """
    Redis, or this process's own memory while Redis is away.

    Login limits and live updates use the cache on almost every request, so
    without this a restart of Redis would take the whole site down.
    """

    def __init__(self, server, params):
        super().__init__(params)
        self._redis = RedisCache(server, dict(params))
        self._memory = LocMemCache("bassa-redis-away", {})
        self._away_until = 0.0

    def _run(self, method: str, *args, **kwargs):
        if time.monotonic() >= self._away_until:
            try:
                return getattr(self._redis, method)(*args, **kwargs)
            except (RedisError, OSError) as error:
                self._away_until = time.monotonic() + RETRY_AFTER
                logger.warning("Redis is not answering (%s). Using memory for %ss.", type(error).__name__, RETRY_AFTER)
        return getattr(self._memory, method)(*args, **kwargs)


def _pass_on(method: str):
    def call(self, *args, **kwargs):
        return self._run(method, *args, **kwargs)

    call.__name__ = method
    return call


for _name in ("add", "get", "set", "touch", "delete", "get_many", "has_key", "incr", "set_many", "delete_many", "clear"):
    setattr(SafeRedisCache, _name, _pass_on(_name))


# ---------- Ready-made answers ----------

VERSION_KEY = "bassa:answers:version"
# Changing anything in these apps makes every ready-made answer out of date.
WATCHED_APPS = {"faculty", "leadership", "guides"}


def forget_answers() -> None:
    cache.set(VERSION_KEY, secrets.token_hex(8), None)


def _on_change(sender, **_kwargs) -> None:
    if sender._meta.app_label in WATCHED_APPS:
        transaction.on_commit(forget_answers)


for _signal in (post_save, post_delete, m2m_changed):
    _signal.connect(_on_change, dispatch_uid=f"bassa-answers-{id(_signal)}")


def remembered(view):
    """
    Keep a view's answer for everyone asking the same thing. Goes under the
    permission check, so nobody is given an answer they may not have. Only for
    answers that do not depend on who is asking, beyond seeing contact details.
    """

    @functools.wraps(view)
    def wrapper(request, *args, **kwargs):
        seconds = settings.ANSWER_CACHE_SECONDS
        # Free-text searches differ every time, so keeping them would only fill the cache.
        if not seconds or request.method != "GET" or request.query_params.get("q"):
            return view(request, *args, **kwargs)
        version = cache.get(VERSION_KEY)
        if version is None:
            forget_answers()
            version = cache.get(VERSION_KEY)
        parts = (settings.BUILD_ID, version, request.build_absolute_uri(), can_see_contacts(request.user))
        key = "bassa:answers:" + hashlib.sha256(repr(parts).encode()).hexdigest()
        kept = cache.get(key)
        if kept is not None:
            return Response(kept)
        response = view(request, *args, **kwargs)
        if response.status_code == 200:
            cache.set(key, response.data, seconds)
        return response

    return wrapper
