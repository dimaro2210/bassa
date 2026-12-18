"""
Load SAMPLE data so the site can be reviewed before real content exists.

Every name, phone number and email below is a placeholder. Replace them in
/admin/ with approved, consented faculty data before launch.

Usage:
    python manage.py seed           # add sample data if the tables are empty
    python manage.py seed --reset   # delete faculty data first, then seed
"""
from datetime import date, datetime, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from faculty.models import (
    Announcement,
    ConstitutionVersion,
    Department,
    FacultyProfile,
    HistoryEvent,
    Programme,
    StaffMember,
)

DEPARTMENTS = [
    {
        "name": "Computer Science",
        "short": "Software, data and computing systems for a digital Africa.",
        "programmes": [("Computer Science", "B.Sc."), ("Cyber Security", "B.Sc.")],
        "staff": [
            ("Dr.", "Preye Ogbotobo", "Senior Lecturer and Head of Department", True),
            ("Mr.", "Daniel Okon", "Lecturer II", False),
            ("Dr.", "Ifeoma Nwosu", "Lecturer I", False),
        ],
    },
    {
        "name": "Microbiology",
        "short": "Microorganisms in health, food, industry and the environment.",
        "programmes": [("Microbiology", "B.Sc.")],
        "staff": [
            ("Dr.", "Oyinkansola Adeyemi", "Senior Lecturer and Head of Department", True),
            ("Mr.", "Timipre Alagoa", "Assistant Lecturer", False),
        ],
    },
    {
        "name": "Biochemistry",
        "short": "The chemistry of living systems, from enzymes to metabolism.",
        "programmes": [("Biochemistry", "B.Sc.")],
        "staff": [
            ("Prof.", "Ebiere Tamuno", "Professor and Head of Department", True),
            ("Dr.", "Kelechi Amadi", "Senior Lecturer", False),
        ],
    },
    {
        "name": "Physics",
        "short": "Matter, energy and the instruments that measure them.",
        "programmes": [("Physics", "B.Sc."), ("Geophysics", "B.Sc.")],
        "staff": [
            ("Dr.", "Ebikabowei Peretu", "Reader and Head of Department", True),
            ("Dr.", "Chinedu Eze", "Lecturer I", False),
        ],
    },
    {
        "name": "Chemistry",
        "short": "Pure and analytical chemistry with strong laboratory practice.",
        "programmes": [("Chemistry", "B.Sc.")],
        "staff": [
            ("Dr.", "Ayibakuro Ebi", "Reader and Head of Department", True),
            ("Mrs.", "Tonye Briggs", "Lecturer I", False),
        ],
    },
    {
        "name": "Environmental Health",
        "short": "Environmental safety, sanitation, toxicology and community health protection.",
        "programmes": [("Environmental Health Science", "B.Sc.")],
        "staff": [
            ("Dr.", "Alaere Woyengikuro", "Senior Lecturer and Head of Department", True),
            ("Mr.", "Tariere Opuama", "Lecturer I", False),
        ],
    },
    {
        "name": "Industrial Chemistry",
        "short": "Chemical process engineering, materials science and industrial production.",
        "programmes": [("Industrial Chemistry", "B.Sc.")],
        "staff": [
            ("Dr.", "Boma Lawson", "Senior Lecturer and Head of Department", True),
            ("Mr.", "Ebitimi Kola", "Lecturer II", False),
        ],
    },
    {
        "name": "Public Health",
        "short": "Epidemiology, disease prevention and community health promotion.",
        "programmes": [("Public Health", "B.Sc.")],
        "staff": [
            ("Dr.", "Ngozi Okafor", "Senior Lecturer and Head of Department", True),
            ("Mrs.", "Precious Yekorogha", "Lecturer I", False),
        ],
    },
    {
        "name": "Mathematics",
        "short": "Pure, applied and statistical mathematics.",
        "programmes": [("Mathematics", "B.Sc."), ("Statistics", "B.Sc.")],
        "staff": [
            ("Prof.", "Seiyefa Diri", "Professor and Head of Department", True),
            ("Dr.", "Musa Bello", "Senior Lecturer", False),
        ],
    },
    {
        "name": "Biology",
        "short": "Biodiversity, ecology and cellular sciences across living organisms.",
        "programmes": [("Biology", "B.Sc.")],
        "staff": [
            ("Dr.", "Tarila Pereowei", "Senior Lecturer and Head of Department", True),
            ("Mrs.", "Ebiowei Douglas", "Lecturer I", False),
        ],
    },
]

HISTORY = [
    (2016, "University of Africa, Toru-Orua established",
     "The Bayelsa State Government founds the University of Africa at Toru-Orua."),
    (2018, "Faculty of Basic and Applied Sciences opens",
     "The first science students are admitted into the Faculty."),
    (2019, "BASSA is formed",
     "Students found the Basic and Applied Sciences Student Association."),
    (2023, "First graduating class",
     "The Faculty celebrates its first set of graduates at convocation."),
    (2026, "Bassa digital platform",
     "The association launches Bassa, one trusted place for faculty information."),
]

ANNOUNCEMENTS = [
    ("Freshers' orientation week",
     "All new students should attend the Faculty orientation in the main lecture theatre. "
     "Bring your admission letter and a passport photograph.", 1),
    ("Course registration closes soon",
     "Complete your course registration on the university portal before the deadline. "
     "Read the portal guide if you need help.", 4),
    ("BASSA general meeting",
     "Every member is invited to the first general meeting of the session. "
     "The executive will present the plan for the year.", 9),
]


class Command(BaseCommand):
    help = "Load sample faculty data for local development and review."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete faculty data first.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            for model in (Announcement, ConstitutionVersion, StaffMember, Programme,
                          Department, HistoryEvent, FacultyProfile):
                model.objects.all().delete()
        elif Department.objects.exists():
            self.stdout.write(self.style.WARNING("Data already exists. Use --reset to reload."))
            return

        FacultyProfile.objects.create(
            overview=(
                "The Faculty of Basic and Applied Sciences trains scientists who solve real "
                "problems. Students learn in modern laboratories, carry out research with "
                "their lecturers and complete industrial training (SIWES) before they graduate."
            ),
            vision=(
                "To be a leading centre of scientific knowledge, research and service in "
                "Africa."
            ),
            mission=(
                "To give every student a strong foundation in science, practical research "
                "skills and the character to serve their community."
            ),
            dean_name="Prof. Dean Name (sample)",
            dean_message=(
                "Welcome to the Faculty of Basic and Applied Sciences. Our doors are open, "
                "our lecturers are here to guide you, and your association, BASSA, is here "
                "to support you. Read the guides, know your leaders, avoid scams and speak "
                "up when something needs to change."
            ),
        )

        for year, title, description in HISTORY:
            HistoryEvent.objects.create(year=year, title=title, description=description)

        for order, item in enumerate(DEPARTMENTS, start=1):
            slug_email = item["name"].lower().replace(" ", "")
            department = Department.objects.create(
                name=item["name"],
                short_description=item["short"],
                overview=(
                    f"The Department of {item['name']} offers rigorous teaching, hands-on "
                    f"practicals and supervised research projects. {item['short']}"
                ),
                contact_email=f"{slug_email}@example.edu.ng",
                contact_phone="+234 800 000 0000",
                office_location="Faculty of Basic and Applied Sciences building",
                display_order=order,
            )
            for name, award in item["programmes"]:
                Programme.objects.create(department=department, name=name, award=award)
            for title, full_name, position, is_hod in item["staff"]:
                first = full_name.split()[0].lower()
                StaffMember.objects.create(
                    title=title,
                    full_name=full_name,
                    position=position,
                    department=department,
                    is_hod=is_hod,
                    official_email=f"{first}.{slug_email}@example.edu.ng",
                    tenure_start=date(2024, 9, 1) if is_hod else None,
                    bio=f"Teaches and supervises research in {item['name'].lower()}.",
                )

        now = timezone.now()
        for title, body, days_ago in ANNOUNCEMENTS:
            Announcement.objects.create(
                title=title, body=body, published_at=now - timedelta(days=days_ago)
            )

        ConstitutionVersion.objects.create(
            version_label="Sample edition",
            version_date=date(2026, 10, 1),
            is_current=True,
            table_of_contents=[
                {"title": "Preamble", "page": 1},
                {"title": "Article 1: Name and motto", "page": 2},
                {"title": "Article 2: Aims and objectives", "page": 2},
                {"title": "Article 3: Membership", "page": 3},
                {"title": "Article 4: Executive council", "page": 4},
                {"title": "Article 5: Elections", "page": 6},
                {"title": "Article 6: Finance", "page": 8},
                {"title": "Article 7: Amendments", "page": 10},
            ],
        )

        self.stdout.write(self.style.SUCCESS("Sample data loaded."))
