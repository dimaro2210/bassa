"""
Load SAMPLE alumni records across all six Faculty departments.

Every name below is invented. Replace them in /django-admin/ with verified alumni
profiles (with photo consent) before launch.

Usage:
    python manage.py seed_alumni
    python manage.py seed_alumni --reset
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from faculty.models import Department
from leadership.models import Alumnus

SAMPLE_ALUMNI = [
    {
        "full_name": "Tamara Ebiakpo",
        "dept_slug": "computer-science",
        "graduation_year": 2024,
        "current_role": "Backend Software Engineer",
        "organization": "Paystack Partner Team",
        "former_office": "BASSA President (2023/2024)",
        "advice": "Build small real projects alongside your coursework and never skip foundational algorithms.",
        "is_featured": True,
    },
    {
        "full_name": "Ifeanyi Okafor",
        "dept_slug": "biochemistry",
        "graduation_year": 2025,
        "current_role": "Clinical Research Associate",
        "organization": "Niger Delta Medical Research Centre",
        "former_office": "BASSA President (2024/2025)",
        "advice": "Take laboratory practicals seriously — your bench discipline in 300L sets you apart after graduation.",
        "is_featured": True,
    },
    {
        "full_name": "Grace Ayibanua",
        "dept_slug": "microbiology",
        "graduation_year": 2024,
        "current_role": "Quality Assurance Microbiologist",
        "organization": "Bayelsa Agro-Foods Ltd.",
        "former_office": "General Secretary (2023/2024)",
        "advice": "Document your SIWES experience properly and keep good relationships with your departmental lecturers.",
        "is_featured": False,
    },
    {
        "full_name": "Musa Abdullahi",
        "dept_slug": "mathematics",
        "graduation_year": 2025,
        "current_role": "Data & Risk Analyst",
        "organization": "Zenith Analytics",
        "former_office": "Financial Secretary (2023–2025)",
        "advice": "Pair your mathematics degree with Python or SQL early; employers value clear quantitative thinking.",
        "is_featured": False,
    },
    {
        "full_name": "Ruth Ekiyor",
        "dept_slug": "chemistry",
        "graduation_year": 2025,
        "current_role": "Environmental Analytical Chemist",
        "organization": "Delta Environmental Labs",
        "former_office": "Treasurer (2024/2025)",
        "advice": "Ask questions during industrial visits and treat your final-year research project like a real publication.",
        "is_featured": False,
    },
    {
        "full_name": "Victor Amah",
        "dept_slug": "physics",
        "graduation_year": 2023,
        "current_role": "Renewable Energy Field Engineer",
        "organization": "SolarGrid West Africa",
        "former_office": "Director of Sports (2024/2025)",
        "advice": "Join technical workshops in Toru-Orua and stay curious about how theory solves everyday energy problems.",
        "is_featured": True,
    },
]


class Command(BaseCommand):
    help = "Load sample alumni profiles."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete alumni records first.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            Alumnus.objects.all().delete()
        elif Alumnus.objects.exists():
            self.stdout.write(self.style.WARNING("Alumni data already exists. Use --reset to reload."))
            return

        departments = {d.slug: d for d in Department.objects.all()}
        for item in SAMPLE_ALUMNI:
            Alumnus.objects.create(
                full_name=item["full_name"],
                department=departments.get(item["dept_slug"]),
                graduation_year=item["graduation_year"],
                current_role=item["current_role"],
                organization=item["organization"],
                former_office=item["former_office"],
                advice=item["advice"],
                is_featured=item["is_featured"],
                is_published=True,
                is_sample=True,
            )

        self.stdout.write(self.style.SUCCESS(f"Sample alumni loaded: {Alumnus.objects.count()} profiles."))
