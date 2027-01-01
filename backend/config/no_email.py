"""Used on a live site that has no email settings."""
from django.core.mail.backends.base import BaseEmailBackend


class EmailNotSetUp(BaseEmailBackend):
    """Fails out loud, so a page never says "we sent you a code" when nothing was sent."""

    def send_messages(self, email_messages):
        raise RuntimeError("Email is not set up. Set EMAIL_HOST, EMAIL_HOST_USER and EMAIL_HOST_PASSWORD.")
