"""
Seed sample digital wall publications (school notices, association flyers,
student club bills, and campus safety campaigns) marked is_sample=True.
"""
from datetime import timedelta
from pathlib import Path
import shutil

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from publications.models import MediaKind, PublicPublication, PublisherType

SAMPLE_PUBLICATIONS = [
    {
        "title": "First Semester Academic Calendar & Course Registration Deadlines",
        "publisher_type": PublisherType.SCHOOL,
        "publisher_name": "Office of the Registrar · UAT",
        "summary": (
            "Official university notice for all returning and fresh FBAS students. "
            "Complete online course registration on my.uat.edu.ng before the portal window closes."
        ),
        "image_name": "student-hub.webp",
        "is_pinned": True,
        "days_ago": 1,
        "external_link": "https://my.uat.edu.ng",
    },
    {
        "title": "FBAS Science Week, Lab Exhibition & Innovation Fair",
        "publisher_type": PublisherType.ASSOCIATION,
        "publisher_name": "BASSA Executive Council",
        "summary": (
            "Join all 10 departments for practical demonstrations, student app pitches, and inter-departmental "
            "competitions at the Faculty Auditorium. Soft-copy schedule attached."
        ),
        "image_name": "science-lab.webp",
        "is_pinned": False,
        "days_ago": 2,
        "external_link": "",
    },
    {
        "title": "Student Developers & Creatives Open Showcase Call",
        "publisher_type": PublisherType.ORGANISATION,
        "publisher_name": "FBAS Tech & Media Collective",
        "summary": (
            "Building a web tool, mobile app, photography brand, or design studio? Submit your project "
            "for the BASSA Apps & Creatives directory instead of pasting paper posters on lecture hall walls."
        ),
        "image_name": "apps-creatives.webp",
        "is_pinned": False,
        "days_ago": 4,
        "external_link": "",
    },
    {
        "title": "Zero-Tolerance Campus Safety & Anti-Harassment Campaign",
        "publisher_type": PublisherType.BRAND,
        "publisher_name": "BASSA Welfare & Ethics Desk",
        "summary": (
            "Know your rights: report physical bullying, cyberbullying, extortion, or lecturer harassment "
            "confidentially through the Safety Alert page with anonymous tracking."
        ),
        "image_name": "safety-support.webp",
        "is_pinned": False,
        "days_ago": 6,
        "external_link": "",
    },
]


class Command(BaseCommand):
    help = "Seed sample digital wall publications."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Replace existing sample publications.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            PublicPublication.objects.filter(is_sample=True).delete()
        if PublicPublication.objects.exists():
            self.stdout.write("Publications already exist. Use --reset to reload sample publications.")
            return

        src_dir = Path(settings.BASE_DIR).parent / "frontend" / "public" / "images"
        dest_dir = Path(settings.MEDIA_ROOT) / "publications" / "images" / "sample"
        dest_dir.mkdir(parents=True, exist_ok=True)

        now = timezone.now()
        for item in SAMPLE_PUBLICATIONS:
            src_file = src_dir / item["image_name"]
            rel_path = ""
            if src_file.exists():
                dest_file = dest_dir / item["image_name"]
                if not dest_file.exists():
                    shutil.copy2(src_file, dest_file)
                rel_path = f"publications/images/sample/{item['image_name']}"

            PublicPublication.objects.create(
                title=item["title"],
                publisher_type=item["publisher_type"],
                publisher_name=item["publisher_name"],
                summary=item["summary"],
                media_kind=MediaKind.IMAGE,
                image=rel_path,
                external_link=item["external_link"],
                is_pinned=item["is_pinned"],
                is_published=True,
                is_sample=True,
                published_at=now - timedelta(days=item["days_ago"]),
            )

        self.stdout.write(self.style.SUCCESS(f"{len(SAMPLE_PUBLICATIONS)} sample publications loaded."))
