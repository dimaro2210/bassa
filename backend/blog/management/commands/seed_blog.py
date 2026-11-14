"""
Load SAMPLE blog categories and posts. Every post is marked is_sample=True
and shows a "Sample" label. Replace them with real BASSA posts before launch.

Usage:
    python manage.py seed_blog           # only if no posts exist
    python manage.py seed_blog --reset   # delete posts and categories first
"""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from blog.models import BlogCategory, BlogPost
from content.workflow import ContentStatus

CATEGORIES = ["News", "Events", "Academics", "Student Life"]

POSTS = [
    (
        "Welcome to Bassa",
        "News",
        "Why the association built one trusted place for faculty information, and what comes next.",
        2,
        [
            "For years, freshers in the Faculty of Basic and Applied Sciences have asked the same questions in the same group chats. Where do I register? Who is my level adviser? Is this fee real?",
            "Bassa puts the answers in one place. You will find your departments, your lecturers, your student leaders, step-by-step portal guides and a scam alert page checked by the association.",
            "This is a handover project. Every part of it is documented so the next executive can run it without the people who built it. If something is missing or wrong, tell us through Student Voice.",
        ],
    ),
    (
        "Freshers' Orientation: What to Expect",
        "Events",
        "A short guide to orientation week, from the welcome address to meeting your department.",
        6,
        [
            "Orientation week is your first look at the Faculty. Expect a welcome from the Dean, short talks from each department and an introduction to your BASSA executives.",
            "Bring your admission letter, a passport photograph and a notebook. Write down your level adviser's name and office: you will need them for course registration.",
            "Most importantly, ask questions. Every senior student was a fresher once, and the association exists to help you settle in.",
        ],
    ),
    (
        "How to Prepare for Your First Practical",
        "Academics",
        "Lab coats, record books and the habits that make practicals easier.",
        12,
        [
            "Practicals are a big part of a science degree. Get a lab coat early and keep a dedicated practical record book for each course.",
            "Read the practical manual before you arrive. Knowing the aim and the steps saves time and makes the lab safer for everyone.",
            "Write your observations as you go, not afterwards. Your lecturers want to see what you actually saw, including results that surprised you.",
        ],
    ),
    (
        "Five Ways to Avoid Fee Scams",
        "Student Life",
        "Scammers target new students every session. These habits keep your money safe.",
        20,
        [
            "Never pay school fees into a personal account, however official the person seems. Official payments start from your portal invoice.",
            "Check every amount against the official fee table on the Bassa Scam Alert page. If it does not match, ask the Bursary before you pay.",
            "Never share your portal password or the code sent to your phone. If someone offers to fix admission or results for money, report it through Student Voice.",
        ],
    ),
    (
        "Meet Your New Executives",
        "News",
        "The 2026/2027 BASSA executive council has taken office. Here is how to reach them.",
        35,
        [
            "A new executive council took office this session. You can see every office holder, and everyone who served before them, on the Student Leaders page.",
            "Each executive has shared their priorities for the year. Read them, hold your leaders to them, and use Student Voice when something needs attention.",
        ],
    ),
]


class Command(BaseCommand):
    help = "Load sample blog posts."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete posts and categories first.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            BlogPost.objects.all().delete()
            BlogCategory.objects.all().delete()
        elif BlogPost.objects.exists():
            self.stdout.write(self.style.WARNING("Posts already exist. Use --reset to reload."))
            return

        categories = {
            name: BlogCategory.objects.get_or_create(name=name, defaults={"display_order": order})[0]
            for order, name in enumerate(CATEGORIES)
        }
        now = timezone.now()
        for title, category, excerpt, days_ago, paragraphs in POSTS:
            # Seed only: published directly. Real posts go through the review workflow.
            BlogPost.objects.create(
                title=title,
                category=categories[category],
                excerpt=excerpt,
                body="\n\n".join(paragraphs),
                author_display="BASSA Editorial Team",
                is_sample=True,
                status=ContentStatus.PUBLISHED,
                published_at=now - timedelta(days=days_ago),
            )
        self.stdout.write(self.style.SUCCESS(f"{len(POSTS)} sample posts loaded (marked as sample)."))
