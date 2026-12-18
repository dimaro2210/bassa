"""
Create the role groups (blueprint section 2.3). Safe to run more than once.

    python manage.py setup_roles

Moderators must also be marked "staff status" in the admin so they can log
in to the moderation queue.
"""
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand

from accounts.roles import ALERT_ADMIN, ALUMNI, CREATIVE_ADMIN, EDITOR, ELECTORAL_ADMIN, MODERATOR, STUDENT


class Command(BaseCommand):
    help = "Create the admin branch and member role groups."

    def handle(self, *args, **options):
        for name in (CREATIVE_ADMIN, ALERT_ADMIN, ELECTORAL_ADMIN, MODERATOR, EDITOR, STUDENT, ALUMNI):
            _, created = Group.objects.get_or_create(name=name)
            self.stdout.write(f"{'Created' if created else 'Exists'}: {name}")
