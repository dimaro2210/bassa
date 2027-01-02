"""
Sends email through Brevo's web address (https://www.brevo.com).

Free hosting plans block the ports ordinary email uses, but not the web. Only
BREVO_API_KEY is needed: the sender is DEFAULT_FROM_EMAIL when set, or else the
first confirmed sender of the Brevo account.
"""
import json
import urllib.error
import urllib.request
from email.utils import parseaddr

from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend

API = "https://api.brevo.com/v3"


class BrevoError(Exception):
    def __init__(self, status: int, text: str):
        super().__init__(text)
        self.status = status


def ask(path: str, body: dict | None = None) -> dict:
    request = urllib.request.Request(
        f"{API}{path}",
        data=None if body is None else json.dumps(body).encode(),
        headers={
            "api-key": settings.BREVO_API_KEY,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (compatible; web service)",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=settings.EMAIL_TIMEOUT) as response:
            return json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as error:
        try:
            text = str(json.loads(error.read()).get("message", ""))
        except (ValueError, AttributeError):
            text = ""
        raise BrevoError(error.code, text[:300] or f"Brevo answered {error.code}.") from None


_sender: dict | None = None


def sender() -> dict:
    global _sender
    if settings.EMAIL_FROM_CHOSEN:
        name, address = parseaddr(settings.DEFAULT_FROM_EMAIL)
        return {"name": name or "BASSA", "email": address}
    if _sender is None:
        ready = [s for s in ask("/senders").get("senders", []) if s.get("active")]
        if not ready:
            raise BrevoError(0, "No sender is confirmed in Brevo yet.")
        _sender = {"name": "BASSA", "email": ready[0]["email"]}
    return _sender


class BrevoEmail(BaseEmailBackend):
    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages:
            page = next((a[0] for a in getattr(message, "alternatives", []) if a[1] == "text/html"), None)
            # Brevo takes no pictures inside an email, so the logo comes from the site.
            words = {"htmlContent": page.replace("cid:logo", f"{settings.SITE_URL}/images/icon-192.png")} if page else {"textContent": message.body}
            try:
                for address in message.recipients():
                    ask("/smtp/email", {"sender": sender(), "to": [{"email": address}], "subject": message.subject, **words})
                sent += 1
            except (BrevoError, OSError):
                if not self.fail_silently:
                    raise
        return sent
