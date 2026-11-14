"""
Daily job (blueprint 6.5): email guide owners when a published guide passes
90 days without verification. Each guide is reported once per stale period.

    python manage.py notify_stale_guides
"""
from django.core.management.base import BaseCommand

from guides import services


class Command(BaseCommand):
    help = "Email owners of guides that need re-checking."

    def handle(self, *args, **options):
        count = services.notify_stale_owners()
        self.stdout.write(self.style.SUCCESS(f"{count} stale guide(s) reported."))
