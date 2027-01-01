"""
Delete the old demo accounts. What they posted stays.

    python manage.py remove_demo_accounts            # list them
    python manage.py remove_demo_accounts --confirm  # delete them
"""
from django.core.management.base import BaseCommand, CommandError

from accounts.demo import demo_accounts, real_super_admin_exists


class Command(BaseCommand):
    help = "Delete the demo accounts, once a real Super admin exists."

    def add_arguments(self, parser):
        parser.add_argument("--confirm", action="store_true")

    def handle(self, *args, **options):
        accounts = demo_accounts()
        for user in accounts:
            self.stdout.write(f"  {user.username}")
        if not options["confirm"]:
            self.stdout.write(f"{accounts.count()} demo account(s). Add --confirm to delete them.")
            return
        if not real_super_admin_exists():
            raise CommandError("Create your own Super admin first (create_super_admin), or nobody could sign in.")
        count = accounts.count()
        accounts.delete()
        self.stdout.write(self.style.SUCCESS(f"Deleted {count} demo account(s)."))
