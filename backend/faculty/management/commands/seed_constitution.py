"""
Management command: seed_constitution
Copies the BASSA Constitution PDF into MEDIA_ROOT and creates a
ConstitutionVersion record pointing to it.

Usage:
  python manage.py seed_constitution
  python manage.py seed_constitution --pdf /path/to/custom.pdf --reset
"""
import shutil
from datetime import date
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from faculty.models import ConstitutionVersion


class Command(BaseCommand):
    help = "Seed the BASSA Constitution PDF into the database."

    # Default source PDF — the one generated from the uploaded DOCX
    DEFAULT_PDF = (
        Path(__file__).resolve().parent.parent.parent.parent.parent
        / "frontend"
        / "public"
        / "docs"
        / "BASSA_Constitution.pdf"
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--pdf",
            default=str(self.DEFAULT_PDF),
            help="Absolute path to the PDF to register.",
        )
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing constitution records first.",
        )

    def handle(self, *args, **options):
        if options["reset"]:
            ConstitutionVersion.objects.all().delete()
            self.stdout.write(self.style.WARNING("Deleted all existing constitution records."))

        if ConstitutionVersion.objects.filter(is_current=True).exists():
            self.stdout.write(
                self.style.WARNING(
                    "A current constitution already exists. Use --reset to replace it."
                )
            )
            return

        src = Path(options["pdf"])
        if not src.exists():
            self.stderr.write(self.style.ERROR(f"PDF not found: {src}"))
            return

        # Copy PDF into MEDIA_ROOT/constitution/
        dest_dir = Path(settings.MEDIA_ROOT) / "constitution"
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / "BASSA_Constitution.pdf"
        shutil.copy2(src, dest)

        relative_path = "constitution/BASSA_Constitution.pdf"

        toc = [
            {"title": "Preamble", "page": 1},
            {"title": "Name and Objectives", "page": 2},
            {"title": "Membership", "page": 3},
            {"title": "Executive Officers", "page": 4},
            {"title": "Elections", "page": 6},
            {"title": "Meetings", "page": 8},
            {"title": "Finance", "page": 10},
            {"title": "Amendments", "page": 12},
            {"title": "Dissolution", "page": 13},
        ]

        ConstitutionVersion.objects.create(
            title="BASSA Constitution",
            version_label="2024 Edition",
            version_date=date(2024, 1, 1),
            file=relative_path,
            table_of_contents=toc,
            is_current=True,
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Constitution seeded successfully → {settings.MEDIA_URL}constitution/BASSA_Constitution.pdf"
            )
        )
