"""
Load four SAMPLE portal guides (blueprint Sprint 4: "four core portal guides").

The steps are general and have NOT been checked against the live portal.
Each guide is saved with is_sample=True so the public page shows a warning.
Before launch, an editor should walk through each guide on my.uat.edu.ng,
add compressed screenshots with alt text, untick "is sample" and use
"Mark verified today".

One guide is dated 100 days old on purpose, to show the "Needs re-check"
badge.

Usage:
    python manage.py seed_guides           # only if no guides exist
    python manage.py seed_guides --reset   # delete guides first
"""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.roles import EDITOR
from guides.models import ContentStatus, Guide, GuideStep

GUIDES = [
    (
        "Sign In to the UAT Portal",
        "ACCOUNT",
        "Get into your portal account with your university Microsoft account.",
        5,
        [
            ("Open the portal", "In your browser, go to my.uat.edu.ng and choose Portal Login."),
            ("Sign in with Microsoft", "Enter the university email and password the ICT unit gave you. The sign-in page is Microsoft's, not a copy: check the address bar before you type."),
            ("Approve the sign-in", "If you are asked to approve the sign-in on your phone, do it. Never share the code with anyone, including BASSA executives."),
            ("Still locked out?", "Visit the ICT unit with your admission letter. Nobody else can reset your account."),
        ],
    ),
    (
        "Register Your Courses",
        "REGISTRATION",
        "Add this semester's courses and print your course form before the deadline.",
        5,
        [
            ("Sign in", "Sign in to the portal (see the guide Sign In to the UAT Portal)."),
            ("Open course registration", "Choose Course Registration, then the current session and semester."),
            ("Add your courses", "Add every compulsory course for your level first, then your electives. Stay within the unit limit shown on the page."),
            ("Submit and print", "Submit the registration, then download and print your course form."),
            ("Get it signed", "Take the printed form to your level adviser for a signature before the deadline."),
        ],
    ),
    (
        "Pay School Fees on the Portal",
        "FEES",
        "Generate your invoice, pay through an official channel and keep your receipt.",
        5,
        [
            ("Sign in", "Sign in to the portal."),
            ("Generate your invoice", "Open Payments and generate the invoice for the fee you are paying."),
            ("Check the amount", "Compare the amount with the official fee table on the Bassa Scam Alert page. If it does not match, stop and ask the Bursary."),
            ("Pay", "Pay with one of the options the portal shows. Never pay into a personal account."),
            ("Keep your receipt", "Download the receipt from your portal account and keep a copy on your phone."),
        ],
    ),
    (
        "Check Your Semester Results",
        "RESULTS",
        "Find your results and GPA, and know who to ask if something looks wrong.",
        100,
        [
            ("Sign in", "Sign in to the portal."),
            ("Open results", "Choose Results, then the session and semester you want."),
            ("Check every course", "Make sure every registered course has a grade and your GPA looks right."),
            ("Report a problem", "If a grade is missing or wrong, see your department's exam officer with your course form."),
        ],
    ),
]


class Command(BaseCommand):
    help = "Load four sample portal guides."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete guides first.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            Guide.objects.all().delete()
        elif Guide.objects.exists():
            self.stdout.write(self.style.WARNING("Guides already exist. Use --reset to reload."))
            return

        User = get_user_model()
        owner, created = User.objects.get_or_create(
            username="bassa-guides",
            defaults={"first_name": "BASSA", "last_name": "Guides Team", "email": "guides@bassa.uat.com"},
        )
        if created:
            owner.set_unusable_password()  # a placeholder owner that cannot log in
            owner.save()
        owner.groups.add(Group.objects.get_or_create(name=EDITOR)[0])

        now = timezone.now()
        for title, category, summary, days_ago, steps in GUIDES:
            verified = now - timedelta(days=days_ago)
            # Seed only: published directly. Real guides go through the review workflow.
            guide = Guide.objects.create(
                title=title,
                category=category,
                summary=summary,
                owner=owner,
                status=ContentStatus.PUBLISHED,
                is_sample=True,
                last_verified_at=verified,
                published_at=verified,
            )
            for order, (step_title, body) in enumerate(steps, start=1):
                GuideStep.objects.create(guide=guide, order=order, title=step_title, body=body)

        self.stdout.write(self.style.SUCCESS(f"{len(GUIDES)} sample guides loaded (marked as sample)."))
