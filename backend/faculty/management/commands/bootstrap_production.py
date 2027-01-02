"""
Idempotent production bootstrap run on container startup (for Render / Docker).

Loads only real content: the departments, the scam advice, the constitution,
and the BASSA executives and past presidents, and only on a fresh database.
Nothing invented is loaded; admins add the rest. This runs on every restart, so once the site has data it must never
write over what admins have changed. Sample elections are never loaded unless
BASSA_LOAD_SAMPLE_ELECTIONS is set (for a UAT/staging deploy).
"""
from datetime import date
import os
from pathlib import Path
import shutil

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from config.services import BROKEN, cloudinary_status
from accounts.matric import fill_department_codes
from accounts.handles import association_account
from accounts.demo import DEMO_USERNAMES, demo_accounts, real_super_admin_exists
from audit.models import AuditLog, record
from elections.models import CandidateApplication, Election
from faculty.management.commands.seed import DEPARTMENTS as SEEDED_DEPARTMENTS
from faculty.models import Announcement, ConstitutionVersion, Department, FacultyProfile, Programme
from leadership import services
from leadership.models import Alumnus, Leader, Office, Tenure
from publications.models import PublicPublication
from publications.services import remove_old_videos
from publications.starter import publish_first_posts

BUNDLED_CONSTITUTION = "constitution/BASSA_Constitution.pdf"
TIDIED = "SAMPLES_REMOVED"
SAMPLE_ELECTION_NEWS = "Faculty-wide executive council election and nomination portal for all Basic & Applied Sciences students."
RETIRED_SAMPLE_NOTE = "Sample candidate taken off the ballot automatically."


def env_on(name: str) -> bool:
    return os.environ.get(name, "").lower() in {"1", "true", "yes", "on"}


PAST_LEADER_META = {
    "Oghenemaro Jude Akwirorogbe": {
        "dept_slug": "biochemistry",
        "photo_file": "oghenemaro-jude-akwirorogbe.jpg",
    },
    "Chukwuma Chiamaka Jennifer": {
        "dept_slug": "microbiology",
        "photo_file": "jennifer-chiamaka-chukwuma.jpg",
    },
    "Comr. Ehnomen Wealth Enogholase": {
        "dept_slug": "computer-science",
        "photo_file": "comr-ehnomen-wealth-enogholase.jpg",
    },
}

PAST_TENURES = [
    # 2025/2026 Executive Council
    (
        "president",
        "2025/2026",
        "Oghenemaro Jude Akwirorogbe",
        "09132762488",
        "09132762488",
        "Consistent service across leadership roles builds lasting trust among students.",
    ),
    (
        "vice-president",
        "2025/2026",
        "Owei Peace",
        "0916 084 4036",
        "0916 084 4036",
        "Standing in steady support of student welfare and academic representation.",
    ),
    (
        "general-secretary",
        "2025/2026",
        "Moses Kelvin",
        "0803 953 3385",
        "0803 953 3385",
        "Accurate secretariat records and timely communication across all departments.",
    ),
    (
        "asst-general-secretary",
        "2025/2026",
        "Esther",
        "0808 526 8965",
        "0808 526 8965",
        "Supporting secretariat coordination and student correspondence.",
    ),
    (
        "financial-secretary",
        "2025/2026",
        "Recess Joy",
        "0814 643 5686",
        "0814 643 5686",
        "Transparent recording and accountability in every financial transaction.",
    ),
    (
        "treasurer",
        "2025/2026",
        "Onoriode Emmanuella Oghenefegor",
        "0902 599 0446",
        "0902 599 0446",
        "Prudent stewardship of association resources for student impact.",
    ),
    (
        "director-of-socials",
        "2025/2026",
        "Osapolor J.R.",
        "0701 037 1064",
        "0701 037 1064",
        "Uniting Basic and Applied Sciences students through vibrant campus events.",
    ),
    (
        "director-of-religion",
        "2025/2026",
        "Akpotor Peace",
        "0802 820 5856",
        "0802 820 5856",
        "Fostering moral harmony, respect, and spiritual wellbeing across campus.",
    ),
    (
        "director-of-sports",
        "2025/2026",
        "Nelson Prosper Korre",
        "0913 653 9150",
        "0913 653 9150",
        "Building teamwork, fitness, and healthy faculty rivalry through sports.",
    ),
    (
        "director-of-welfare",
        "2025/2026",
        "Emmanuel Philomena",
        "0816 848 9458",
        "0816 848 9458",
        "Listening with empathy and advocating swiftly for student wellbeing.",
    ),
    (
        "public-relations-officer",
        "2025/2026",
        "David Peremobowei",
        "0902 393 5204",
        "0902 393 5204",
        "Delivering timely, verified information to every science student.",
    ),
    (
        "provost",
        "2025/2026",
        "Seyifa Satari",
        "0816 284 2269",
        "0816 284 2269",
        "Upholding order, protocol, and mutual respect at BASSA assemblies.",
    ),
    # Earlier Executive Tenures
    (
        "vice-president",
        "2024/2025",
        "Oghenemaro Jude Akwirorogbe",
        "09132762488",
        "09132762488",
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
    # 2023/2024 Executive Council
    (
        "president",
        "2023/2024",
        "Comr. Ehnomen Wealth Enogholase",
        "+234 808 423 7129",
        "+234 808 423 7129",
        "Laying strong foundations of student representation, unity, and purposeful service.",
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
        "general-secretary",
        "2023/2024",
        "Jasmine Oyindenyefa",
        "",
        "",
        "Accurate secretariat records, coordination, and timely student communication.",
    ),
    (
        "director-of-socials",
        "2023/2024",
        "Emmanuel",
        "",
        "",
        "Uniting Basic and Applied Sciences students through memorable campus social life.",
    ),
]

PAST_PRESIDENT_ALUMNI = [
    {
        "full_name": "Oghenemaro Jude Akwirorogbe",
        "dept_slug": "biochemistry",
        "graduation_year": 2026,
        "current_role": "Past BASSA President (2025/2026)",
        "organization": "Faculty of Basic & Applied Sciences",
        "former_office": "BASSA President (2025/2026) · Vice President (2024/2025)",
        "advice": "Lead with consistency—every role you serve prepares you for greater responsibility.",
        "phone": "09132762488",
        "whatsapp": "09132762488",
        "photo_file": "oghenemaro-jude-akwirorogbe.jpg",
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
        "photo_file": "comr-ehnomen-wealth-enogholase.jpg",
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
        "Keeping every student informed accurately, promptly, and truthfully across all 10 departments.",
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

# Statements written for the people above, not by them. Kept only so that
# remove_sample_data can recognise and clear them; they are never loaded.
GENERATED_QUOTES = [
    *(row[5] for row in PAST_TENURES),
    *(row[10] for row in REAL_EXECUTIVES),
    *(row["advice"] for row in PAST_PRESIDENT_ALUMNI),
]


class Command(BaseCommand):
    help = "Idempotently seed production database, media assets, and executives."

    def handle(self, *args, **options):
        call_command("setup_roles")
        if not Department.objects.exists() and not Office.objects.exists():
            self._load_initial_content()
        self._restore_bundled_photos()

        # Constitution PDF: check frontend/public/docs or built frontend/dist/docs
        pdf_candidates = [
            Path(settings.BASE_DIR).parent / "frontend" / "public" / "docs" / "BASSA_Constitution.pdf",
            Path(settings.FRONTEND_DIST_DIR) / "docs" / "BASSA_Constitution.pdf",
        ]
        pdf_path = next((p for p in pdf_candidates if p.exists()), None)
        if pdf_path:
            call_command("seed_constitution", pdf=str(pdf_path))
            # Our own PDF goes back after a host wipes its disk. One an admin uploaded is not ours to replace.
            target = Path(settings.MEDIA_ROOT) / BUNDLED_CONSTITUTION
            if ConstitutionVersion.objects.filter(file=BUNDLED_CONSTITUTION).exists() and not target.exists():
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(pdf_path, target)

        if env_on("BASSA_LOAD_SAMPLE_ELECTIONS"):
            call_command("seed_elections")
        else:
            self._retire_sample_elections()
        if env_on("BASSA_REMOVE_SAMPLE_DATA"):
            call_command("remove_sample_data", confirm=True)
        self._ensure_env_superuser()
        self._remove_demo_accounts()
        try:
            self._tidy_once()
        except Exception as error:  # noqa: BLE001 - tried again at the next start; the site must open either way
            self.stderr.write(f"Not tidied yet: {type(error).__name__}: {error}")
        remove_old_videos()
        self._connect_services()
        self.stdout.write(self.style.SUCCESS("Production bootstrap complete."))

    @transaction.atomic
    def _tidy_once(self):
        """
        Once for each site: take away the invented content earlier versions loaded, and put
        BASSA's real posts in place of the invented ones. The note in the audit log stops it
        running again, so a later choice by an admin is never undone.
        """
        if AuditLog.objects.filter(action=TIDIED).exists():
            return
        had_samples = PublicPublication.objects.filter(is_sample=True).exists()
        before = {"accounts": get_user_model().objects.count(), "posts": PublicPublication.objects.count()}
        call_command("remove_sample_data", confirm=True, stdout=self.stdout)
        Announcement.objects.filter(body__startswith=SAMPLE_ELECTION_NEWS).delete()
        bassa = association_account()
        if had_samples:
            publish_first_posts()
        after = {"accounts": get_user_model().objects.count(), "posts": PublicPublication.objects.count()}
        record(None, TIDIED, bassa, before=before, after=after)

    def _connect_services(self):
        """
        Bundled photos go to Cloudinary too, and the log says what is connected.
        A key that does not work is noted for settings.py, so pictures keep
        coming from this server's disk. Never stops the site.
        """
        problem_file = settings.CLOUDINARY_PROBLEM_FILE
        try:
            problem_file.unlink(missing_ok=True)
            if settings.CLOUDINARY_URL:
                state, text = cloudinary_status()
                if state == BROKEN:
                    problem_file.write_text(text, encoding="utf-8")
                else:
                    call_command("move_media_to_cloud", stdout=self.stdout)
            call_command("check_services", stdout=self.stdout)
        except Exception as error:  # noqa: BLE001
            self.stderr.write(f"Photo storage is not ready: {type(error).__name__}")

    @transaction.atomic
    def _load_initial_content(self):
        """All or nothing, so a crash part way is retried in full on the next start."""
        FacultyProfile.objects.get_or_create(pk=1)
        self._sync_departments()
        call_command("seed_scams", advice_only=True)
        self._sync_executives()
        self._sync_past_presidents_and_alumni()

    def _restore_bundled_photos(self):
        """
        Put bundled photo files back after a host wipes its disk. Files only:
        the database is not touched, and a photo without consent stays away.
        """
        assets_dir = Path(settings.BASE_DIR) / "leadership" / "seed_assets" / "leaders"
        for model, folder in ((Leader, "leaders"), (Alumnus, "alumni")):
            photos = model.objects.filter(photo_consent=True, photo__startswith=f"{folder}/")
            for name in photos.values_list("photo", flat=True):
                source = assets_dir / Path(name).name
                target = Path(settings.MEDIA_ROOT) / name
                if source.exists() and not target.exists():
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(source, target)

    @transaction.atomic
    def _retire_sample_elections(self):
        """
        Earlier versions put invented candidates on a live ballot. Take them off
        once, and close an election that has nobody real in it. The note marks
        what was handled, so a later decision by an admin is left alone.
        """
        samples = CandidateApplication.objects.filter(
            applicant__isnull=True, payment_reference__startswith="SEED-", screening_status="APPROVED"
        ).exclude(screening_notes=RETIRED_SAMPLE_NOTE)
        election_ids = set(samples.values_list("position__election_id", flat=True))
        if not election_ids:
            return
        samples.update(screening_status="REJECTED", screening_notes=RETIRED_SAMPLE_NOTE)
        for election in Election.objects.filter(pk__in=election_ids):
            candidates = CandidateApplication.objects.filter(position__election=election)
            if not candidates.filter(screening_status="APPROVED").exists():
                election.voting_open = False
            if not candidates.filter(applicant__isnull=False).exists():
                election.nominations_open = False
            election.save()
        self.stdout.write("Sample candidates taken off the ballot.")

    @transaction.atomic
    def _sync_departments(self):
        """Ensure the exact 10 BASSA departments exist with their programmes."""
        from django.utils.text import slugify

        expected_slugs = {slugify(item["name"]) for item in SEEDED_DEPARTMENTS}
        # Remove old placeholder Biotechnology department if not in the active 10
        Department.objects.filter(slug="biotechnology").exclude(slug__in=expected_slugs).delete()

        for order, item in enumerate(SEEDED_DEPARTMENTS, start=1):
            slug = slugify(item["name"])
            dept, created = Department.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": item["name"],
                    "short_description": item["short"],
                    "overview": item["short"],
                    "office_location": "Faculty of Basic and Applied Sciences building",
                    "display_order": order,
                },
            )
            if not created and dept.display_order != order:
                dept.display_order = order
                dept.save(update_fields=["display_order"])

            if not dept.programmes.exists():
                for pname, award in item["programmes"]:
                    Programme.objects.create(department=dept, name=pname, award=award)

        # Ensure Chemistry no longer lists a duplicate Industrial Chemistry programme if Industrial Chemistry is its own department
        chem = Department.objects.filter(slug="chemistry").first()
        if chem and Department.objects.filter(slug="industrial-chemistry").exists():
            chem.programmes.filter(name="Industrial Chemistry").delete()
        fill_department_codes(Department)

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
                    philosophy="",
                )
            elif current.leader.full_name != full_name:
                # Replace seeded sample holder without violating tenure start_date rules
                current.leader = leader
                current.session_label = "2026/2027"
                current.save(update_fields=["leader", "session_label"])

    @transaction.atomic
    def _sync_past_presidents_and_alumni(self):
        # Normalize prior name spellings without leaving orphan records
        Leader.objects.filter(full_name="Jennifer Chiamaka Chukwuma").update(
            full_name="Chukwuma Chiamaka Jennifer"
        )
        Alumnus.objects.filter(full_name="Jennifer Chiamaka Chukwuma").update(
            full_name="Chukwuma Chiamaka Jennifer"
        )
        Leader.objects.filter(full_name="Akwirorogbr Oghenemaro Jude").update(
            full_name="Oghenemaro Jude Akwirorogbe"
        )
        Alumnus.objects.filter(full_name="Akwirorogbr Oghenemaro Jude").update(
            full_name="Oghenemaro Jude Akwirorogbe"
        )

        # Ensure historical office "Director of Religion" exists (inactive for current 2026/2027 council)
        Office.objects.get_or_create(
            slug="director-of-religion",
            defaults={
                "name": "Director of Religion",
                "description": "Coordinates moral, religious, and interfaith wellbeing across the Faculty.",
                "display_order": 12,
                "is_active": False,
            },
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
                if changed:
                    tenure.save(update_fields=changed)
            else:
                try:
                    start_yr = int(session_label.split("/")[0])
                except (ValueError, IndexError):
                    start_yr = 2025
                Tenure.objects.create(
                    office=office,
                    leader=leader,
                    session_label=session_label,
                    start_date=date(start_yr, 10, 1),
                    end_date=date(start_yr + 1, 9, 30),
                    philosophy="",
                )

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

    def _remove_demo_accounts(self):
        """Their passwords are in the public repository, so they must not exist on a live site."""
        accounts = demo_accounts()
        if real_super_admin_exists():
            accounts.delete()
        else:
            accounts.update(is_active=False)

    def _ensure_env_superuser(self):
        email = os.environ.get("DJANGO_SUPERUSER_EMAIL", "").strip()
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD", "")
        username = os.environ.get("DJANGO_SUPERUSER_USERNAME", "bassa-admin").strip()
        if not email or not password:
            return
        User = get_user_model()
        if not User.objects.filter(is_superuser=True).exclude(username__in=DEMO_USERNAMES).exists():
            User.objects.create_superuser(username=username, email=email, password=password)
