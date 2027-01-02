"""
ASGI config for the Bassa backend.

Serves both standard Django HTTP endpoints and non-blocking async SSE streams
under Gunicorn + UvicornWorker in production.
"""
import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

from .queue import Queue  # noqa: E402

application = Queue(get_asgi_application())
