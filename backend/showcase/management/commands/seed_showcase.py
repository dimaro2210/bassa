"""
Load sample FBAS Student Apps/Projects and Creative Profiles (marked is_sample=True)
so the Showcase Hub has realistic entries awaiting real student submissions.
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from faculty.models import Department
from showcase.models import AppCategory, CreativeCraft, CreativeProfile, StudentProject, SubmissionStatus

SAMPLE_PROJECTS = [
    {
        "title": "UAT CGPA & Course Unit Planner",
        "tagline": "Calculate semester GPA, CGPA projections, and verify credit limits before portal registration.",
        "description": "Built for UAT science undergraduates to plan core and elective course units safely each semester without hitting overload limits.",
        "category": AppCategory.WEB,
        "builder_name": "Computer Science 300L Dev Group",
        "dept_slug": "computer-science",
        "student_level": "300L",
        "tech_stack": "React, TypeScript, Tailwind CSS",
        "live_url": "https://my.uat.edu.ng",
        "download_url": "",
        "source_url": "https://github.com/dimaro2210/bassa",
        "is_featured": True,
    },
    {
        "title": "FBAS Lab Safety & Titration Simulator",
        "tagline": "Interactive stoichiometry and microbiology biosafety reference companion.",
        "description": "A lightweight pocket tool designed for 100L-300L Chemistry, Biochemistry, and Microbiology lab practical preparation.",
        "category": AppCategory.SCIENCE,
        "builder_name": "FBAS Science Software Collective",
        "dept_slug": "chemistry",
        "student_level": "400L",
        "tech_stack": "Python, Vite PWA, WebAssembly",
        "live_url": "https://github.com/dimaro2210/bassa",
        "download_url": "https://github.com/dimaro2210/bassa",
        "source_url": "",
        "is_featured": True,
    },
    {
        "title": "Toru-Orua Study Notes Reader APK",
        "tagline": "Offline lecture PDF reader, timetable alerts, and exam countdown for Android.",
        "description": "Packaged Android utility built to help FBAS students organize past questions and lecture handouts offline without heavy mobile data usage.",
        "category": AppCategory.MOBILE,
        "builder_name": "Sample Student Developer",
        "dept_slug": "computer-science",
        "student_level": "400L",
        "tech_stack": "Flutter, Dart, SQLite",
        "live_url": "",
        "download_url": "https://github.com/dimaro2210/bassa",
        "source_url": "",
        "is_featured": False,
    },
    {
        "title": "SIWES Logbook Formatter & Assistant",
        "tagline": "Clean weekly technical summary templates tailored for FBAS Industrial Training.",
        "description": "Helps 300L & 400L science students organize weekly logbook summaries and IT defense slide outlines clearly.",
        "category": AppCategory.AI_DATA,
        "builder_name": "FBAS Data & Research Circle",
        "dept_slug": "mathematics",
        "student_level": "300L",
        "tech_stack": "TypeScript, Python, FastAPI",
        "live_url": "https://github.com/dimaro2210/bassa",
        "download_url": "",
        "source_url": "",
        "is_featured": False,
    },
]

SAMPLE_CREATIVES = [
    {
        "full_name": "FBAS Creative Collective",
        "brand_name": "UAT Campus Visuals",
        "craft": CreativeCraft.CONTENT_CREATION,
        "dept_slug": "microbiology",
        "student_level": "300L",
        "bio": "Campus reels, student life storytelling, and official FBAS event highlights. Follow directly on TikTok and WhatsApp.",
        "tiktok_handle": "@uatfbas",
        "instagram_handle": "",
        "is_featured": True,
    },
    {
        "full_name": "Sample Graphic Designer",
        "brand_name": "Studio Atom Graphics",
        "craft": CreativeCraft.GRAPHIC_DESIGN,
        "dept_slug": "computer-science",
        "student_level": "300L",
        "bio": "Event flyers, election campaign posters, department merch mockups, and clean brand identity work.",
        "tiktok_handle": "@uatfbas",
        "instagram_handle": "uatfbas",
        "is_featured": True,
    },
    {
        "full_name": "Sample Campus Photographer",
        "brand_name": "Toru-Orua Lens",
        "craft": CreativeCraft.PHOTOGRAPHY,
        "dept_slug": "biochemistry",
        "student_level": "400L",
        "bio": "Matriculation portraits, convocation photography, lab documentaries, and association dinner coverage.",
        "instagram_handle": "uatfbas",
        "tiktok_handle": "",
        "is_featured": False,
    },
    {
        "full_name": "Sample Fashion & Event Stylist",
        "brand_name": "Deola Looks UAT",
        "craft": CreativeCraft.FASHION,
        "dept_slug": "biology",
        "student_level": "300L",
        "bio": "Dinner night styling, cultural day attire curation, and executive photoshoot direction for FBAS students.",
        "tiktok_handle": "@uatfbas",
        "instagram_handle": "uatfbas",
        "is_featured": False,
    },
]


class Command(BaseCommand):
    help = "Seed sample approved Student Apps/Projects and Creative Profiles."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Replace existing sample showcase records.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            StudentProject.objects.filter(is_sample=True).delete()
            CreativeProfile.objects.filter(is_sample=True).delete()

        if StudentProject.objects.exists() and CreativeProfile.objects.exists():
            self.stdout.write("Showcase data already exists. Use --reset to reload sample items.")
            return

        departments = {d.slug: d for d in Department.objects.all()}

        if not StudentProject.objects.exists():
            for item in SAMPLE_PROJECTS:
                StudentProject.objects.create(
                    title=item["title"],
                    tagline=item["tagline"],
                    description=item["description"],
                    category=item["category"],
                    builder_name=item["builder_name"],
                    department=departments.get(item["dept_slug"]),
                    student_level=item["student_level"],
                    tech_stack=item["tech_stack"],
                    live_url=item["live_url"],
                    download_url=item["download_url"],
                    source_url=item["source_url"],
                    status=SubmissionStatus.APPROVED,
                    is_featured=item["is_featured"],
                    is_sample=True,
                )

        if not CreativeProfile.objects.exists():
            for item in SAMPLE_CREATIVES:
                CreativeProfile.objects.create(
                    full_name=item["full_name"],
                    brand_name=item["brand_name"],
                    craft=item["craft"],
                    department=departments.get(item["dept_slug"]),
                    student_level=item["student_level"],
                    bio=item["bio"],
                    tiktok_handle=item["tiktok_handle"],
                    instagram_handle=item["instagram_handle"],
                    status=SubmissionStatus.APPROVED,
                    is_featured=item["is_featured"],
                    is_sample=True,
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Showcase loaded: {StudentProject.objects.count()} projects, {CreativeProfile.objects.count()} creatives."
            )
        )
