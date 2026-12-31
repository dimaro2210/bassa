"""
Load SAMPLE scam-awareness content.

The fee amounts below are placeholders, NOT real University of Africa fees.
The schedule is saved with is_sample=True, so the public page shows a
warning until an administrator enters the Bursary's verified figures and
unticks "is sample".

Usage:
    python manage.py seed_scams           # only if no fee schedule exists
    python manage.py seed_scams --reset   # delete scam content first
"""
from datetime import date
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from scams.models import Fee, FeeSchedule, PaymentChannel, RedFlag

SAMPLE_FEES = [
    ("Acceptance fee", "New students", Decimal("50000.00"), "Paid once, after accepting admission on JAMB CAPS."),
    ("Tuition (first semester)", "All students", Decimal("150000.00"), ""),
    ("Tuition (second semester)", "All students", Decimal("150000.00"), ""),
    ("Faculty laboratory fee", "All students", Decimal("15000.00"), "Covers practical consumables."),
    ("BASSA association dues", "All students", Decimal("3000.00"), "Paid once per session."),
]

CHANNELS = [
    (
        "UAT Academic Portal",
        "Log in at my.uat.edu.ng, generate your invoice and pay with the options the portal "
        "shows. Your receipt appears in your portal account straight away.",
        "https://my.uat.edu.ng",
    ),
    (
        "Bursary office, in person",
        "Visit the Bursary on campus with your portal invoice. Always collect an official "
        "receipt before you leave.",
        "",
    ),
]

RED_FLAGS = [
    (
        "Someone asks you to pay into a personal account",
        "University fees never go into an individual's bank account, POS terminal or mobile "
        "wallet. Stop and report it.",
    ),
    (
        "A fee you cannot find on this page or your portal",
        "If a charge is not on your portal invoice or the official fee table, ask the Bursary "
        "before you pay.",
    ),
    (
        "An offer to fix admission, results or registration for money",
        "No student, staff member or agent can buy you admission, change a grade or skip "
        "registration. These offers are always scams.",
    ),
    (
        "A request for your portal password or one-time code",
        "Staff and BASSA executives will never ask for your password or the code sent to your "
        "phone. Anyone who asks wants to take over your account.",
    ),
    (
        "Pressure to pay today or lose your place",
        "Scammers invent deadlines to stop you checking. Real deadlines are on your portal and "
        "on official university notices.",
    ),
    (
        "A payment link that does not end in uat.edu.ng",
        "Check the address before you enter card details. Official payment starts from "
        "my.uat.edu.ng.",
    ),
]


class Command(BaseCommand):
    help = "Load sample scam-awareness content (placeholder fees)."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete scam content first.")
        parser.add_argument("--advice-only", action="store_true", help="Skip the placeholder fee table.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            for model in (Fee, FeeSchedule, PaymentChannel, RedFlag):
                model.objects.all().delete()
        elif FeeSchedule.objects.exists():
            self.stdout.write(self.style.WARNING("Scam content already exists. Use --reset to reload."))
            return

        for order, (name, description, url) in enumerate(CHANNELS):
            PaymentChannel.objects.create(name=name, description=description, url=url, display_order=order)
        for order, (title, explanation) in enumerate(RED_FLAGS):
            RedFlag.objects.create(title=title, explanation=explanation, display_order=order)
        if options["advice_only"]:
            self.stdout.write(self.style.SUCCESS("Scam advice loaded."))
            return

        schedule = FeeSchedule.objects.create(
            session_label="2026/2027",
            effective_date=date(2026, 9, 1),
            source="Sample figures for review only",
            verified_by="Not yet verified",
            last_verified=date(2026, 11, 1),
            is_sample=True,
            is_current=True,
        )
        for order, (name, applies_to, amount, notes) in enumerate(SAMPLE_FEES):
            Fee.objects.create(
                schedule=schedule,
                name=name,
                applies_to=applies_to,
                amount_naira=amount,
                notes=notes,
                display_order=order,
            )

        self.stdout.write(self.style.SUCCESS("Sample scam content loaded (marked as sample)."))
