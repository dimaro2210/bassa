"""
Every email BASSA sends. Each kind has its own design in templates/mailer/.

send("welcome", user.email, name="Ada", steps=[...])
"""
import html
import logging
import re
import threading
from email.mime.image import MIMEImage
from pathlib import Path

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, get_connection
from django.template.loader import render_to_string

logger = logging.getLogger(__name__)
LOGO = Path(__file__).with_name("logo.png")

# Subject, then the line an inbox shows beside it. A code is never in either,
# because both can appear on a locked phone.
KINDS = {
    "verify_email": ("Confirm your email for BASSA", "Your 6-digit code is inside."),
    "reset_password": ("Your BASSA password reset code", "Use it to choose a new password."),
    "welcome": ("Welcome to BASSA, {name}", "Your account is ready."),
    "membership": ("About your BASSA membership", "An admin has checked your details."),
    "help_reply": ("A reply from BASSA support", "We have answered your message."),
    "password_changed": ("Your BASSA password was changed", "If this was not you, act now."),
    "passkey_added": ("Fingerprint or face login is on", "If this was not you, act now."),
    "account_deleted": ("Your BASSA account is deleted", "This is the last email about it."),
    "from_admin": ("{subject}", "A message from BASSA."),
    "account_status": ("About your BASSA account", "The status of your account has changed."),
    "admin_login": ("Your BASSA {role} login", "Sign in and choose your own password."),
    "admin_invite": ("You are invited to be BASSA {role}", "Accept it with the account you already have."),
    "admin_code": ("Your BASSA admin code", "Your 6-digit code is inside."),
    "security_alert": ("Security alert: {title}", "Something on BASSA needs your attention."),
    "report": ("{title}, {period}", "Students, posts and admin activity."),
    "urgent_report": ("Urgent safety report {code}", "Please open it now."),
    "overdue": ("Student Voice replies are late", "Students are waiting for an answer."),
    "approvals": ("Waiting for your approval", "Apps and creatives to review."),
    "candidates": ("Candidates to check", "Payments and screening for the election."),
    "candidate_update": ("Your candidacy: {stamp}", "An update from the Electoral admin."),
    "privacy_request": ("New privacy request {reference}", "Open the admin panel to handle it."),
    "stale_guide": ("Please re-check the guide \"{title}\"", "Students see that it is out of date."),
}


def _as_text(page: str) -> str:
    """The same words without the design, for apps that show plain text."""
    page = re.sub(r"(?s)<head>.*?</head>|<div style=\"display:none.*?</div>", "", page)
    page = re.sub(r'(?s)<a href="([^"]+)"[^>]*>(.*?)</a>', r"\2: \1", page)
    page = re.sub(r"(?s)</td>\s*<td[^>]*height:54px[^>]*>", "", page)  # the code's digits stay together
    page = re.sub(r"<br>|</(p|div|h1|h2|tr|table|blockquote)>", "\n", page)
    text = html.unescape(re.sub(r"<[^>]+>", " ", page))
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip() + "\n"


def render(kind: str, logo: str = "cid:logo", **context) -> tuple[str, str, str]:
    """(subject, plain text, design)"""
    subject, preview = KINDS[kind]
    # A name with a line break must not be able to add email headers.
    subject = re.sub(r"\s+", " ", subject.format(**context)).strip()
    page = render_to_string(
        f"mailer/{kind}.html",
        {**context, "subject": subject, "preview": preview, "logo": logo,
         "site": settings.SITE_URL, "admin": settings.ADMIN_PANEL_URL},
    )
    return subject, _as_text(page), page


def send(kind: str, *addresses: str, **context) -> int:
    """Send one email to each address, so nobody sees the others. Raises if the email service fails."""
    recipients = [address for address in dict.fromkeys(addresses) if address]
    if not recipients:
        return 0
    subject, text, page = render(kind, **context)
    messages = []
    for address in recipients:
        message = EmailMultiAlternatives(subject, text, None, [address])
        message.mixed_subtype = "related"  # the logo belongs to the design, it is not an attachment
        message.attach_alternative(page, "text/html")
        logo = MIMEImage(LOGO.read_bytes())
        logo.add_header("Content-ID", "<logo>")
        logo.add_header("Content-Disposition", "inline", filename="bassa.png")
        message.attach(logo)
        messages.append(message)
    return get_connection().send_messages(messages) or 0


def _send_or_log(kind: str, addresses, context) -> None:
    try:
        send(kind, *addresses, **context)
    except Exception:
        logger.exception("Could not send the %s email", kind)


def notify(kind: str, *addresses: str, **context) -> None:
    """
    send(), for when the email is a courtesy: nobody waits for it, and a failure
    is logged while the work goes on. Pass plain values, not database rows.
    """
    if settings.EMAIL_IN_BACKGROUND:
        threading.Thread(target=_send_or_log, args=(kind, addresses, context), daemon=True).start()
    else:
        _send_or_log(kind, addresses, context)
