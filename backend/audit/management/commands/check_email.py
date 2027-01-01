"""
Send one test email with the settings in backend/.env.

    python manage.py check_email someone@example.com
"""
import smtplib

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Send a test email and explain in plain words if it fails."

    def add_arguments(self, parser):
        parser.add_argument("address")

    def handle(self, *args, **options):
        if "console" in settings.EMAIL_BACKEND:
            raise CommandError("No email password yet. Fill in EMAIL_HOST_USER and EMAIL_HOST_PASSWORD in backend/.env.")
        try:
            send_mail(
                "BASSA email is working",
                "This is a test from the BASSA website. If you can read it, codes and password resets will arrive too.",
                None,
                [options["address"]],
            )
        except smtplib.SMTPAuthenticationError:
            raise CommandError("The email address or app password was refused. Create a new app password.") from None
        except (smtplib.SMTPSenderRefused, smtplib.SMTPRecipientsRefused):
            raise CommandError("The email service refused the sender or the receiver address.") from None
        except (OSError, smtplib.SMTPException):
            raise CommandError("The email service could not be reached. Check your internet, and the host and port.") from None
        self.stdout.write(self.style.SUCCESS("Sent. Check the inbox, and the spam folder too."))
