"""
Send the reports and reminders that are due. Run once a day by the host's timer.

    python manage.py send_scheduled_emails
"""
from django.core.management.base import BaseCommand

from mailer.reports import run


class Command(BaseCommand):
    help = "Send the daily reminders, the weekly report and the semester report when due."

    def handle(self, *args, **options):
        done = run()
        self.stdout.write(f"Sent: {', '.join(done)}." if done else "Nothing was due.")
