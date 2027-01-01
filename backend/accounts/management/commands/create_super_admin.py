"""
Create a Super admin. Run by the technical team; it asks for each detail and
the password is typed privately.

    python manage.py create_super_admin
"""
from getpass import getpass

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import transaction

from accounts.models import AdminAccountMeta
from accounts.roles import SUPER_ADMIN
from audit.models import record


class Command(BaseCommand):
    help = "Create a Super admin, who manages the site without Django admin."

    def _ask(self, label: str, check, secret: bool = False) -> str:
        while True:
            value = getpass(label) if secret else input(label).strip()
            try:
                check(value)
                return value
            except ValidationError as exc:
                self.stderr.write(" ".join(exc.messages))

    def handle(self, *args, **options):
        User = get_user_model()

        def name_ok(value):
            if len(value) < 3:
                raise ValidationError("Enter the full name.")

        def email_ok(value):
            validate_email(value)
            if User.objects.filter(email__iexact=value).exists():
                raise ValidationError("An account with this email already exists.")

        try:
            full_name = self._ask("Full name: ", name_ok)
            email = self._ask("Email: ", email_ok).lower()
            first, _, last = full_name.partition(" ")
            draft = User(email=email, first_name=first, last_name=last)
            self.stdout.write("Nothing shows on screen while you type the password.")
            password = self._ask("Password: ", lambda v: validate_password(v, draft), secret=True)
            if getpass("Password again: ") != password:
                raise CommandError("The two passwords are different. Nothing was created. Run this again.")
        except (KeyboardInterrupt, EOFError):
            raise CommandError("Stopped. Nothing was created.") from None

        base = email.split("@", 1)[0].replace("+", "-")[:40] or "admin"
        username, n = base, 1
        while User.objects.filter(username__iexact=username).exists():
            n += 1
            username = f"{base}-{n}"
        with transaction.atomic():
            user = User.objects.create_user(
                username=username, email=email, password=password, first_name=first, last_name=last
            )
            user.groups.add(Group.objects.get_or_create(name=SUPER_ADMIN)[0])
            AdminAccountMeta.objects.create(user=user, branch_title="Super admin")
            record(None, "ADMIN_ACCOUNT_CREATED", user, after={"branch": "SUPER_ADMIN"})
        self.stdout.write(self.style.SUCCESS("Super admin created. Sign in on the website with this email."))
