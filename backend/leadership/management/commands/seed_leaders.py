"""
Load SAMPLE student leadership history: offices, leaders and four sessions
of tenures, built through services.change_tenure so the rules are exercised.

Every name below is invented. Replace them in /django-admin/ with the real BASSA
office holders (with photo consent) before launch.

Usage:
    python manage.py seed_leaders           # only if no offices exist
    python manage.py seed_leaders --reset   # delete leadership data first
"""
from datetime import date

from django.core.management.base import BaseCommand
from django.db import transaction

from audit.models import AuditLog
from leadership import services
from leadership.models import Leader, Office, Tenure

OFFICES = [
    ("President", "Leads the association and represents students to the Faculty."),
    ("Vice President", "Supports the President and leads when the President is absent."),
    ("General Secretary", "Keeps records, minutes and official correspondence."),
    ("Financial Secretary", "Records all money received and issues receipts."),
    ("Treasurer", "Keeps the association's funds and pays approved expenses."),
    ("Public Relations Officer", "Shares news and speaks for the association."),
    ("Director of Welfare", "Looks after student wellbeing and handles welfare cases."),
    ("Director of Sports", "Organises sports and the Faculty games."),
]

SESSIONS = [
    ("2023/2024", date(2023, 10, 2)),
    ("2024/2025", date(2024, 10, 1)),
    ("2025/2026", date(2025, 10, 1)),
    ("2026/2027", date(2026, 10, 1)),
]

# One row per session, one name per office (same order as OFFICES).
# Some students move up, for example a Vice President later becomes President.
HOLDERS = [
    ["Tamara Ebiakpo", "Ifeanyi Okafor", "Grace Ayibanua", "Musa Abdullahi", "Blessing Tonye", "Kingsley Ere", "Joy Ogbe", "Samuel Dimie"],
    ["Ifeanyi Okafor", "Preye Alagoa", "Faith Emmanuel", "Musa Abdullahi", "Ruth Ekiyor", "Daniel Ebi", "Joy Ogbe", "Victor Amah"],
    ["Preye Alagoa", "Esther Owei", "Faith Emmanuel", "Chidi Nwankwo", "Ruth Ekiyor", "Mercy Okoro", "Timi Sapele", "Victor Amah"],
    ["Esther Owei", "Ayebatari Diri", "Ngozi Eze", "Chidi Nwankwo", "Ebiye Tari", "Mercy Okoro", "Timi Sapele", None],
]

PHILOSOPHY = "Service first: every student should know where to go and who to ask."


class Command(BaseCommand):
    help = "Load sample student leadership history."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete leadership data first.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            Tenure.objects.all().delete()
            Leader.objects.all().delete()
            Office.objects.all().delete()
            AuditLog.objects.filter(object_type="Office").delete()
        elif Office.objects.exists():
            self.stdout.write(self.style.WARNING("Leadership data already exists. Use --reset to reload."))
            return

        offices = [
            Office.objects.create(name=name, description=description, display_order=order)
            for order, (name, description) in enumerate(OFFICES)
        ]
        leaders: dict[str, Leader] = {}

        for (session, start), names in zip(SESSIONS, HOLDERS):
            for office, name in zip(offices, names):
                if name is None:
                    # Leave this office vacant this session, to show the vacant state.
                    services.end_current_tenure(office, date(start.year, 9, 30))
                    continue
                if name not in leaders:
                    leaders[name] = Leader.objects.create(full_name=name)
                leader = leaders[name]
                services.change_tenure(office, leader, session, start, philosophy=PHILOSOPHY)

        self.stdout.write(self.style.SUCCESS(
            f"Sample leadership loaded: {len(offices)} offices, {len(leaders)} leaders, "
            f"{Tenure.objects.count()} tenures."
        ))
