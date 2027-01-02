"""Reads the one-line PostgreSQL address that hosting companies give out."""
import os
from urllib.parse import parse_qsl, unquote, urlparse


def database_from_url(url: str, shared: bool = False) -> dict:
    """`shared` is for the web server. A command such as migrate does one thing and ends."""
    parsed = urlparse(url)
    # Keep settings such as ?sslmode=require, which encrypts the connection.
    options = dict(parse_qsl(parsed.query))
    if shared:
        # A few connections for everyone. Each is given back after every request, so a
        # thousand open pages need no more of them than ten do.
        options["pool"] = {"min_size": 1, "max_size": int(os.environ.get("DB_POOL_SIZE", "20")), "timeout": 30}
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(parsed.path.lstrip("/")),
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "localhost",
        "PORT": str(parsed.port or "5432"),
        "OPTIONS": options,
        # Kept connections belong to a thread, and here every request has a new one.
        "CONN_MAX_AGE": 0,
        # Replace a connection the host closed, for example during its maintenance.
        "CONN_HEALTH_CHECKS": True,
    }
