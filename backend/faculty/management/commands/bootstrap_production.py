"""
Idempotent production bootstrap run on container startup (for Render / Docker).

Seeds initial departments, guides, scams, blog, alumni, constitution,
elections, and the real 2026/2027 BASSA Executive Council with photos when
running against a fresh database. Safe to re-run on every deploy.
"""
from datetime import date
import os
from pathlib import Path
import shutil

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import StudentProfile
from accounts.roles import STUDENT
from faculty.models import Department
from leadership import services
from leadership.models import Alumnus, Leader, Office, Tenure

PAST_LEADER_META = {
    "Akwirorogbr Oghenemaro Jude": {
        "dept_slug": "biochemistry",
        "photo_file": "",
    },
    "Chukwuma Chiamaka Jennifer": {
        "dept_slug": "microbiology",
        "photo_file": "jennifer-chiamaka-chukwuma.jpg",
    },
    "Comr. Ehnomen Wealth Enogholase": {
        "dept_slug": "computer-science",
        "photo_file": "",
    },
}

PAST_TENURES = [
    (
        "president",
        "2025/2026",
        "Akwirorogbr Oghenemaro Jude",
        "+234 701 237 2891",
        "+234 701 237 2891",
        "Consistent service across leadership roles builds lasting trust among students.",
    ),
    (
        "vice-president",
        "2024/2025",
        "Akwirorogbr Oghenemaro Jude",
        "+234 701 237 2891",
        "+234 701 237 2891",
        "Supporting executive leadership with steady coordination across all departments.",
    ),
    (
        "president",
        "2024/2025",
        "Chukwuma Chiamaka Jennifer",
        "+234 706 578 1681",
        "+234 706 578 1681",
        "Empowering every science student to lead, excel academically, and represent BASSA with pride.",
    ),
    (
        "vice-president",
        "2023/2024",
        "Chukwuma Chiamaka Jennifer",
        "+234 706 578 1681",
        "+234 706 578 1681",
        "Strengthening student support and academic orientation across the Faculty.",
    ),
    (
        "president",
        "2023/2024",
        "Comr. Ehnomen Wealth Enogholase",
        "+234 808 423 7129",
        "+234 808 423 7129",
        "Laying strong foundations of student representation, unity, and purposeful service.",
    ),
]

PAST_PRESIDENT_ALUMNI = [
    {
        "full_name": "Akwirorogbr Oghenemaro Jude",
        "dept_slug": "biochemistry",
        "graduation_year": 2026,
        "current_role": "Past BASSA President (2025/2026)",
        "organization": "Faculty of Basic & Applied Sciences",
        "former_office": "BASSA President (2025/2026) · Vice President (2024/2025)",
        "advice": "Lead with consistency—every role you serve prepares you for greater responsibility.",
        "phone": "+234 701 237 2891",
        "whatsapp": "+234 701 237 2891",
        "photo_file": "",
    },
    {
        "full_name": "Chukwuma Chiamaka Jennifer",
        "dept_slug": "microbiology",
        "graduation_year": 2025,
        "current_role": "Past BASSA President (2024/2025)",
        "organization": "Faculty of Basic & Applied Sciences",
        "former_office": "BASSA President (2024/2025) · Vice President (2023/2024)",
        "advice": "Build others up as you serve; strong leadership outlives every academic session.",
        "phone": "+234 706 578 1681",
        "whatsapp": "+234 706 578 1681",
        "photo_file": "jennifer-chiamaka-chukwuma.jpg",
    },
    {
        "full_name": "Comr. Ehnomen Wealth Enogholase",
        "dept_slug": "computer-science",
        "graduation_year": 2024,
        "current_role": "Past BASSA President (2023/2024)",
        "organization": "Faculty of Basic & Applied Sciences",
        "former_office": "BASSA President (2023/2024)",
        "advice": "Stay committed to service and integrity across every season of university life.",
        "phone": "+234 808 423 7129",
        "whatsapp": "+234 808 423 7129",
        "photo_file": "",
    },
]

REAL_EXECUTIVES = [
    (
        "president",
        "President",
        "Leads the association and represents students to the Faculty.",
        1,
        "Dimaro T. Godsgift",
        "400L",
        "computer-science",
        "dimaro-t-godsgift.jpg",
        "09015587636",
        "08060239813",
        "Transforming followers into leaders and leaders into agents of positive change.",
    ),
    (
        "vice-president",
        "Vice President",
        "Supports the President and leads when the President is absent.",
        2,
        "Comr. John O. Patience",
        "400L",
        "computer-science",
        "comr-john-o-patience.jpg",
        "+234 814 879 9454",
        "+234 814 879 9454",
        "Standing beside every student to turn academic challenges into shared progress.",
    ),
    (
        "general-secretary",
        "General Secretary",
        "Keeps records, minutes and official correspondence.",
        3,
        "Comr. Alade Korede",
        "300L",
        "microbiology",
        "comr-alade-korede.jpg",
        "+234 906 349 5037",
        "+234 906 349 5037",
        "Clear records, faithful minutes, and transparent communication keep the association accountable.",
    ),
    (
        "asst-general-secretary",
        "Asst. General Secretary",
        "Assists the General Secretary with records, minutes, and secretariat correspondence.",
        4,
        "Comr. Diare U. Christabel",
        "400L",
        "biochemistry",
        "comr-diare-u-christabel.jpg",
        "+234 704 204 6778",
        "+234 704 204 6778",
        "Consistent secretariat coordination ensures no student request or notice is ever overlooked.",
    ),
    (
        "financial-secretary",
        "Financial Secretary",
        "Records all money received and issues receipts.",
        5,
        "Comr. Gobless Bonus",
        "400L",
        "mathematics",
        "comr-gobless-bonus.jpg",
        "+234 701 515 1383",
        "+234 701 515 1383",
        "Every naira received is documented accurately and accounted for with student trust in mind.",
    ),
    (
        "treasurer",
        "Treasurer",
        "Keeps the association's funds and pays approved expenses.",
        6,
        "Comr. Andamo-kuse Augustine O.",
        "300L",
        "computer-science",
        "comr-andamo-kuse-augustine-o.jpg",
        "+234 810 358 5839",
        "+234 810 358 5839",
        "Prudent stewardship of BASSA funds turns student dues into measurable impact.",
    ),
    (
        "public-relations-officer",
        "Public Relations Officer",
        "Shares news and speaks for the association.",
        7,
        "Comr. Oluwagbotemi O. Heritage",
        "400L",
        "microbiology",
        "comr-oluwagbotemi-o-heritage.jpg",
        "+234 814 812 3656",
        "+234 814 812 3656",
        "Keeping every student informed accurately, promptly, and truthfully across all 8 departments.",
    ),
    (
        "director-of-welfare",
        "Director of Welfare",
        "Looks after student wellbeing and handles welfare cases.",
        8,
        "Comr. Emmanuel Captain",
        "",
        None,
        "comr-emmanuel-captain.jpg",
        "+234 707 761 0153",
        "+234 707 761 0153",
        "Student wellbeing comes first\u2014listening with empathy and acting swiftly on campus concerns.",
    ),
    (
        "director-of-socials",
        "Director of Socials",
        "Organises student social events, faculty week, and student engagement.",
        9,
        "Comr. Marvin Ogboka",
        "300L",
        "microbiology",
        "comr-marvin-ogboka.jpg",
        "+234 808 343 3809",
        "+234 808 343 3809",
        "Building vibrant campus memories that unite Basic and Applied Sciences beyond the lecture hall.",
    ),
    (
        "director-of-sports",
        "Director of Sports",
        "Organises sports and the Faculty games.",
        10,
        "Biowei Samuel Oyinebrakumo",
        "",
        None,
        "biowei-samuel-oyinebrakumo.jpg",
        "+234 708 678 7090",
        "+234 708 678 7090",
        "Teamwork, discipline, and healthy competition bring energy and unity to our faculty.",
    ),
    (
        "provost",
        "Provost",
        "Maintains order, discipline, and protocol at BASSA meetings and events.",
        11,
        "Comr. Orere O. Jethro",
        "400L",
        "computer-science",
        "comr-orere-o-jethro.jpg",
        "+234 916 534 2874",
        "+234 916 534 2874",
        "Order, respect, and protocol give every assembly and decision the dignity it deserves.",
    ),
]


class Command(BaseCommand):
    help = "Idempotently seed production database, media assets, and executives."

    def handle(self, *args, **options):
        call_command("seed")
        call_command("seed_scams")
        call_command("seed_leaders")
        call_command("setup_roles")
        call_command("seed_guides")
        call_command("seed_blog")
        call_command("seed_alumni")

        # Constitution PDF: check frontend/public/docs or built frontend/dist/docs
        pdf_candidates = [
            Path(settings.BASE_DIR).parent / "frontend" / "public" / "docs" / "BASSA_Constitution.pdf",
            Path(settings.FRONTEND_DIST_DIR) / "docs" / "BASSA_Constitution.pdf",
        ]
        pdf_path = next((p for p in pdf_candidates if p.exists()), None)
        if pdf_path:
            call_command("seed_constitution", pdf=str(pdf_path))

        self._sync_executives()
        self._sync_past_presidents_and_alumni()
        call_command("seed_elections")
        call_command("seed_showcase")
        self._ensure_demo_student()
        self._ensure_env_superuser()
        self.stdout.write(self.style.SUCCESS("Production bootstrap complete."))

    @transaction.atomic
    def _sync_executives(self):
        assets_dir = Path(settings.BASE_DIR) / "leadership" / "seed_assets" / "leaders"
        media_leaders_dir = Path(settings.MEDIA_ROOT) / "leaders"
        media_leaders_dir.mkdir(parents=True, exist_ok=True)
        departments = {d.slug: d for d in Department.objects.all()}

        for (
            slug,
            title,
            description,
            order,
            full_name,
            level,
            dept_slug,
            photo_file,
            phone,
            whatsapp,
            philosophy,
        ) in REAL_EXECUTIVES:
            office, _ = Office.objects.get_or_create(
                slug=slug,
                defaults={"name": title, "description": description, "display_order": order},
            )
            if office.display_order != order:
                office.display_order = order
                office.save(update_fields=["display_order"])

            src_photo = assets_dir / photo_file
            dest_photo = media_leaders_dir / photo_file
            if src_photo.exists() and not dest_photo.exists():
                shutil.copy2(src_photo, dest_photo)

            leader = Leader.objects.filter(full_name=full_name).first()
            if leader is None:
                leader = Leader.objects.create(
                    full_name=full_name,
                    level=level,
                    department=departments.get(dept_slug) if dept_slug else None,
                    photo=f"leaders/{photo_file}",
                    photo_consent=True,
                    phone=phone,
                    whatsapp=whatsapp,
                )
            else:
                changed = []
                if level and leader.level != level:
                    leader.level = level
                    changed.append("level")
                if dept_slug and leader.department_id != getattr(departments.get(dept_slug), "id", None):
                    leader.department = departments.get(dept_slug)
                    changed.append("department")
                if not leader.photo or not (media_leaders_dir / Path(str(leader.photo)).name).exists():
                    leader.photo = f"leaders/{photo_file}"
                    changed.append("photo")
                if not leader.photo_consent:
                    leader.photo_consent = True
                    changed.append("photo_consent")
                if phone and leader.phone != phone:
                    leader.phone = phone
                    changed.append("phone")
                if whatsapp and leader.whatsapp != whatsapp:
                    leader.whatsapp = whatsapp
                    changed.append("whatsapp")
                if changed:
                    leader.save(update_fields=changed)

            current = Tenure.objects.filter(office=office, end_date__isnull=True).first()
            if current is None:
                services.change_tenure(
                    office,
                    leader,
                    "2026/2027",
                    date(2026, 10, 1),
                    philosophy=philosophy,
                )
            elif current.leader.full_name != full_name:
                # Replace seeded sample holder without violating tenure start_date rules
                current.leader = leader
                current.session_label = "2026/2027"
                current.philosophy = philosophy
                current.save(update_fields=["leader", "session_label", "philosophy"])
            elif current.philosophy != philosophy:
                current.philosophy = philosophy
                current.save(update_fields=["philosophy"])

    @transaction.atomic
    def _sync_past_presidents_and_alumni(self):
        # Normalize prior name spelling without leaving orphan records
        Leader.objects.filter(full_name="Jennifer Chiamaka Chukwuma").update(
            full_name="Chukwuma Chiamaka Jennifer"
        )
        Alumnus.objects.filter(full_name="Jennifer Chiamaka Chukwuma").update(
            full_name="Chukwuma Chiamaka Jennifer"
        )

        assets_dir = Path(settings.BASE_DIR) / "leadership" / "seed_assets" / "leaders"
        media_leaders_dir = Path(settings.MEDIA_ROOT) / "leaders"
        media_alumni_dir = Path(settings.MEDIA_ROOT) / "alumni"
        media_leaders_dir.mkdir(parents=True, exist_ok=True)
        media_alumni_dir.mkdir(parents=True, exist_ok=True)
        departments = {d.slug: d for d in Department.objects.all()}

        for office_slug, session_label, full_name, phone, whatsapp, philosophy in PAST_TENURES:
            office = Office.objects.filter(slug=office_slug).first()
            if office is None:
                continue

            meta = PAST_LEADER_META.get(full_name, {})
            dept = departments.get(meta.get("dept_slug", ""))
            photo_file = meta.get("photo_file", "")

            if photo_file:
                src_photo = assets_dir / photo_file
                dest_leader_photo = media_leaders_dir / photo_file
                if src_photo.exists() and not dest_leader_photo.exists():
                    shutil.copy2(src_photo, dest_leader_photo)

            leader, created = Leader.objects.get_or_create(
                full_name=full_name,
                defaults={
                    "phone": phone,
                    "whatsapp": whatsapp,
                    "department": dept,
                    "photo": f"leaders/{photo_file}" if photo_file else "",
                    "photo_consent": bool(photo_file),
                },
            )
            if not created:
                changed = []
                if leader.phone != phone:
                    leader.phone = phone
                    changed.append("phone")
                if leader.whatsapp != whatsapp:
                    leader.whatsapp = whatsapp
                    changed.append("whatsapp")
                if dept and leader.department_id != dept.id:
                    leader.department = dept
                    changed.append("department")
                if photo_file and (
                    not leader.photo or not (media_leaders_dir / Path(str(leader.photo)).name).exists()
                ):
                    leader.photo = f"leaders/{photo_file}"
                    changed.append("photo")
                if photo_file and not leader.photo_consent:
                    leader.photo_consent = True
                    changed.append("photo_consent")
                if changed:
                    leader.save(update_fields=changed)

            tenure = Tenure.objects.filter(office=office, session_label=session_label).first()
            if tenure is not None:
                changed = []
                if tenure.leader_id != leader.pk:
                    tenure.leader = leader
                    changed.append("leader")
                if tenure.philosophy != philosophy:
                    tenure.philosophy = philosophy
                    changed.append("philosophy")
                if changed:
                    tenure.save(update_fields=changed)

        # Replace sample placeholder past-president alumni cards with verified past presidents.
        Alumnus.objects.filter(
            is_sample=True,
            full_name__in=["Tamara Ebiakpo", "Ifeanyi Okafor"],
        ).delete()

        for entry in PAST_PRESIDENT_ALUMNI:
            dept = departments.get(entry.get("dept_slug", ""))
            photo_file = entry.get("photo_file", "")
            defaults = {
                "department": dept,
                "graduation_year": entry["graduation_year"],
                "current_role": entry["current_role"],
                "organization": entry["organization"],
                "former_office": entry["former_office"],
                "advice": entry["advice"],
                "phone": entry["phone"],
                "whatsapp": entry["whatsapp"],
                "is_featured": True,
                "is_published": True,
                "is_sample": False,
            }
            if photo_file:
                src_photo = assets_dir / photo_file
                dest_alumni_photo = media_alumni_dir / photo_file
                if src_photo.exists() and not dest_alumni_photo.exists():
                    shutil.copy2(src_photo, dest_alumni_photo)
                defaults["photo"] = f"alumni/{photo_file}"
                defaults["photo_consent"] = True

            Alumnus.objects.update_or_create(
                full_name=entry["full_name"],
                defaults=defaults,
            )

    def _ensure_demo_student(self):
        User = get_user_model()
        email = "adaeze.okafor@student.uat.edu.ng"
        cs_dept = Department.objects.filter(slug="computer-science").first()
        student_group = Group.objects.filter(name=STUDENT).first()
        user = User.objects.filter(username="demo-student").first() or User.objects.filter(email=email).first()
        if user is None:
            user = User.objects.create_user(
                username="demo-student",
                email=email,
                first_name="Adaeze",
                last_name="Okafor",
                password="DemoStudent!2026",
            )
        else:
            user.email = email
            user.first_name = "Adaeze"
            user.last_name = "Okafor"
            user.is_staff = False
            user.is_superuser = False
            user.is_active = True
            user.set_password("DemoStudent!2026")
            user.save()
        if student_group and not user.groups.filter(pk=student_group.pk).exists():
            user.groups.add(student_group)
        StudentProfile.objects.update_or_create(
            user=user,
            defaults={
                "matric_number": "UAT26/03/04/0001",
                "department": cs_dept,
                "level": "100L",
            },
        )

    def _ensure_env_superuser(self):
        email = os.environ.get("DJANGO_SUPERUSER_EMAIL", "").strip()
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD", "")
        username = os.environ.get("DJANGO_SUPERUSER_USERNAME", "bassa-admin").strip()
        if not email or not password:
            return
        User = get_user_model()
        if not User.objects.filter(is_superuser=True).exists():
            User.objects.create_superuser(username=username, email=email, password=password)
