"""Reads the one-line PostgreSQL address that hosting companies give out."""
from urllib.parse import parse_qsl, unquote, urlparse


def database_from_url(url: str) -> dict:
    parsed = urlparse(url)
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(parsed.path.lstrip("/")),
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "localhost",
        "PORT": str(parsed.port or "5432"),
        # Keep settings such as ?sslmode=require, which encrypts the connection.
        "OPTIONS": dict(parse_qsl(parsed.query)),
        "CONN_MAX_AGE": 600,
        # Replace a connection the host closed, for example during its maintenance.
        "CONN_HEALTH_CHECKS": True,
    }
