"""
Create local demo accounts for every BASSA role so developers can test login
and permissions across Student, Alumni, Editor, Moderator and Super admin views.

Usage:
    python manage.py seed_demo_users
"""
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import StudentProfile
from accounts.roles import ALUMNI, EDITOR, MODERATOR, STUDENT
from faculty.models import Department

DEMO_ACCOUNTS = [
    {
        "username": "demo-student",
        "email": "adaeze.okafor@student.uat.edu.ng",
        "first_name": "Adaeze",
        "last_name": "Okafor",
        "password": "DemoStudent!2026",
        "group": STUDENT,
        "is_staff": False,
        "is_superuser": False,
    },
    {
        "username": "demo-alumni",
        "email": "alumni@bassa.uat.com",
        "first_name": "Tunde",
        "last_name": "Bamidele",
        "password": "DemoAlumni!2026",
        "group": ALUMNI,
        "is_staff": False,
        "is_superuser": False,
    },
    {
        "username": "demo-editor",
        "email": "editor@bassa.uat.com",
        "first_name": "Chisom",
        "last_name": "Eze",
        "password": "DemoEditor!2026",
        "group": EDITOR,
        "is_staff": True,
        "is_superuser": False,
    },
    {
        "username": "demo-moderator",
        "email": "moderator@bassa.uat.com",
        "first_name": "Ibrahim",
        "last_name": "Musa",
        "password": "DemoModerator!2026",
        "group": MODERATOR,
        "is_staff": True,
        "is_superuser": False,
    },
    {
        "username": "demo-admin",
        "email": "admin@bassa.uat.com",
        "first_name": "BASSA",
        "last_name": "Admin",
        "password": "DemoAdmin!2026",
        "group": None,
        "is_staff": True,
        "is_superuser": True,
    },
]


class Command(BaseCommand):
    help = "Create local demo accounts for Student, Alumni, Editor, Moderator and Super admin."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Allow creating demo users even when DEBUG is False.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError("Refusing to seed demo accounts with DEBUG=False without --force.")

        groups = {
            name: Group.objects.get_or_create(name=name)[0]
            for name in (STUDENT, ALUMNI, EDITOR, MODERATOR)
        }

        User = get_user_model()
        lines = [
            "BASSA local demo login credentials (development only — never use in production)",
            "",
        ]

        for entry in DEMO_ACCOUNTS:
            user, created = User.objects.get_or_create(
                username=entry["username"],
                defaults={"email": entry["email"]},
            )
            user.email = entry["email"]
            user.first_name = entry["first_name"]
            user.last_name = entry["last_name"]
            user.is_staff = entry["is_staff"]
            user.is_superuser = entry["is_superuser"]
            user.is_active = True
            user.set_password(entry["password"])
            user.save()

            user.groups.clear()
            if entry["group"]:
                user.groups.add(groups[entry["group"]])

            if entry["group"] == STUDENT:
                cs_dept = Department.objects.filter(slug="computer-science").first()
                StudentProfile.objects.update_or_create(
                    user=user,
                    defaults={
                        "matric_number": "UAT26/03/04/0001",
                        "department": cs_dept,
                        "level": "100L",
                    },
                )

            role_label = "Super admin" if entry["is_superuser"] else entry["group"]
            verb = "Created" if created else "Updated"
            self.stdout.write(f"{verb} {role_label}: {entry['email']}")
            lines.append(
                f"{role_label:<12} | email: {entry['email']:<26} | password: {entry['password']}"
            )

        creds_path = Path(settings.BASE_DIR) / "dev-credentials.txt"
        creds_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        self.stdout.write(self.style.SUCCESS(f"Saved credentials to {creds_path}"))
