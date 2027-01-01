"""
Create the role groups. Safe to run more than once.

    python manage.py setup_roles
"""
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand

from accounts.roles import ADMIN_GROUPS, ALUMNI, STUDENT


class Command(BaseCommand):
    help = "Create the admin and member role groups."

    def handle(self, *args, **options):
        for name in (*ADMIN_GROUPS, STUDENT, ALUMNI):
            _, created = Group.objects.get_or_create(name=name)
            self.stdout.write(f"{'Created' if created else 'Exists'}: {name}")
