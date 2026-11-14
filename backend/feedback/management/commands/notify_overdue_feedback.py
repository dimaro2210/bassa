"""
Daily job (blueprint 6.3): email moderators about Student Voice submissions
that are past their response target. Each submission is reported once.

Schedule it once a day, for example with cron or the hosting platform's
scheduler:

    python manage.py notify_overdue_feedback
"""
from django.core.management.base import BaseCommand

from feedback import services


class Command(BaseCommand):
    help = "Email moderators about overdue Student Voice submissions."

    def handle(self, *args, **options):
        count = services.notify_overdue()
        self.stdout.write(self.style.SUCCESS(f"{count} overdue submission(s) reported."))
