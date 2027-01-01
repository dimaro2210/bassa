"""
Try the online database in LIVE_DATABASE_URL (backend/.env). Changes nothing.

    python manage.py check_live_database
"""
import time

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import OperationalError, connections


class Command(BaseCommand):
    help = "Check that the online database can be reached, without changing it."

    def handle(self, *args, **options):
        if "live" not in settings.DATABASES:
            if settings.LIVE_DATABASE_URL:
                raise CommandError("That is not a full address. Copy it again: it starts with postgresql://")
            raise CommandError("No address yet. Paste it after LIVE_DATABASE_URL= in backend/.env and save the file.")
        connection = connections["live"]
        try:
            started = time.monotonic()
            connection.ensure_connection()
            opened = time.monotonic() - started
        except (OperationalError, ValueError) as exc:
            raise CommandError(f"Could not connect. {self._reason(str(exc))}") from None
        with connection.cursor() as cursor:
            started = time.monotonic()
            cursor.execute("SELECT current_setting('server_version')")
            version = cursor.fetchone()[0]
            trip = time.monotonic() - started
            cursor.execute("SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
            tables = cursor.fetchone()[0]
        encrypted = connection.connection.info.pgconn.ssl_in_use
        self.stdout.write(self.style.SUCCESS("Connected."))
        self.stdout.write(f"PostgreSQL version: {version}")
        self.stdout.write(f"Encrypted: {'yes' if encrypted else 'NO. Add ?sslmode=require to the end of the address.'}")
        self.stdout.write(f"Tables in it: {tables}")
        self.stdout.write(f"Time to connect: {opened * 1000:.0f} ms, then {trip * 1000:.0f} ms for each question")
        connection.close()

    def _reason(self, message: str) -> str:
        """Plain words, and never the address itself."""
        text = message.lower()
        if "password" in text or "authentication" in text:
            return "The username or password is wrong. Copy the address again."
        if "resolve" in text or "getaddrinfo" in text or "translate host" in text:
            return "The host name was not found. Copy the whole address again, and check your internet."
        if "refused" in text or "timeout" in text or "timed out" in text:
            return "The server did not answer. Check that the database is running, then try again."
        if "does not exist" in text:
            return "That database name does not exist on the server. Copy the address again."
        return "Check that you copied the whole address, starting with postgresql://."
