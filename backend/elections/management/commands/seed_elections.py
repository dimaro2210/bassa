"""
Seed sample BASSA elections (Faculty, Departmental across all 10 departments,
Senate, and Class Rep), electoral positions, approved sample candidates, and
Faculty payment configuration.
"""
from decimal import Decimal
import uuid

from django.core.management.base import BaseCommand
from django.db import transaction

from elections.models import CandidateApplication, Election, ElectionConfig, ElectoralPosition
from faculty.models import Department


SAMPLE_ACCOUNT_NUMBER = "0000000000"
SAMPLE_ELECTION_SLUGS = (
    "faculty-executive-election-2026-2027",
    "departmental-election-2026-2027",
    "senate-election-2026-2027",
    "class-rep-election-2026-2027",
)


class Command(BaseCommand):
    help = "Seed Faculty, Departmental, Senate and Class Rep elections."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Clear existing election records first.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            CandidateApplication.objects.all().delete()
            ElectoralPosition.objects.all().delete()
            Election.objects.all().delete()
        elif Election.objects.exists():
            self.stdout.write(self.style.WARNING("Elections already exist. Use --reset to reload."))
            return

        config = ElectionConfig.get_solo()
        if not config.faculty_account_number:
            config.faculty_bank_name = "SAMPLE BANK"
            config.faculty_account_name = "SAMPLE ACCOUNT, DO NOT PAY"
            config.faculty_account_number = SAMPLE_ACCOUNT_NUMBER
            config.save()
        departments = {d.slug: d for d in Department.objects.all()}

        faculty_el = Election.objects.create(
            title="2026/2027 BASSA Faculty Executive Election",
            slug="faculty-executive-election-2026-2027",
            election_type="FACULTY",
            session_label="2026/2027",
            description="Faculty-wide executive council election and nomination portal for all Basic & Applied Sciences students.",
            nominations_open=True,
            voting_open=True,
            show_results=False,
            publish_announcement=True,
            display_order=1,
        )

        faculty_positions = [
            ("President", "Lead the BASSA Executive Council and represent students at the Faculty Board.", "400L", "3.50", "10000.00"),
            ("Vice President", "Coordinate academic welfare, orientation, and student initiatives.", "300L - 400L", "3.50", "8000.00"),
            ("General Secretary", "Manage official BASSA correspondence, minutes, and secretariat.", "300L - 400L", "3.20", "7000.00"),
            ("Financial Secretary", "Oversee dues transparency, budgets, and approved expenditure.", "300L - 400L", "3.20", "7000.00"),
            ("Public Relations Officer", "Manage announcements, student guides, and faculty communications.", "200L - 400L", "3.00", "5000.00"),
        ]
        fac_pos_objs = []
        for idx, (title, desc, lvl, cgpa, fee) in enumerate(faculty_positions, start=1):
            fac_pos_objs.append(
                ElectoralPosition.objects.create(
                    election=faculty_el,
                    title=title,
                    description=desc,
                    level_requirement=lvl,
                    min_cgpa=Decimal(cgpa),
                    form_fee_naira=Decimal(fee),
                    display_order=idx,
                )
            )

        sample_faculty_candidates = [
            (fac_pos_objs[0], "Dimaro T. Godsgift", "UAT/CSC/2023/014", "computer-science", "400L", "4.32", "CURRENT", "BASSA President 2026/2027", "Transforming followers into leaders and leaders into agents of positive change."),
            (fac_pos_objs[0], "Ebiwari K. Pere", "UAT/BCH/2023/009", "biochemistry", "400L", "4.18", "PAST", "Biochemistry Academic Director", "Expanding peer tutorials, lab access, and transparent student welfare."),
            (fac_pos_objs[1], "Comr. John O. Patience", "UAT/CSC/2023/022", "computer-science", "400L", "4.25", "CURRENT", "BASSA Vice President", "Strengthening student mentorship, orientation week, and academic support."),
            (fac_pos_objs[1], "Tariere S. Amadi", "UAT/CHM/2023/011", "chemistry", "300L", "3.94", "PAST", "300L Course Rep", "Championing student lab safety and exam timetable advocacy."),
            (fac_pos_objs[2], "Kurotimi D. Owei", "UAT/PHY/2023/005", "physics", "300L", "4.05", "NONE", "", "Digital secretariat records and timely publication of faculty notices."),
            (fac_pos_objs[3], "Peremoboere A. Zuofa", "UAT/MTH/2023/018", "mathematics", "300L", "4.41", "PAST", "Maths Dept Financial Sec", "Clear quarterly financial reports and verified portal payment channels."),
            (fac_pos_objs[4], "Timi E. Alagoa", "UAT/BIO/2024/031", "biology", "300L", "3.78", "NONE", "", "Fast, accurate updates across all 10 departments of the Faculty."),
        ]
        for pos, name, matric, dept_slug, cls, cgpa, off_status, off_det, reason in sample_faculty_candidates:
            CandidateApplication.objects.create(
                position=pos,
                full_name=name,
                matric_number=matric,
                department=departments.get(dept_slug),
                student_class=cls,
                cgpa=Decimal(cgpa),
                office_status=off_status,
                prior_office_details=off_det,
                reasons_to_apply=reason,
                accepted_rules=True,
                payment_method="BANK_TRANSFER",
                payment_reference=f"SEED-{uuid.uuid4().hex[:8].upper()}",
                amount_naira=pos.form_fee_naira,
                payment_status="PAID",
                paid_to_account="Zenith Bank Plc — Faculty of Basic and Applied Sciences (BASSA) UAT",
                screening_status="APPROVED",
            )

        dept_el = Election.objects.create(
            title="2026/2027 Departmental Associations Election",
            slug="departmental-election-2026-2027",
            election_type="DEPARTMENTAL",
            session_label="2026/2027",
            description="Select your department to view departmental offices, apply as a candidate, or cast your vote.",
            nominations_open=True,
            voting_open=True,
            show_results=False,
            display_order=2,
        )

        for dept in Department.objects.all().order_by("display_order", "name"):
            pres = ElectoralPosition.objects.create(
                election=dept_el,
                department=dept,
                title=f"{dept.name} President",
                description=f"Lead student representation and academic coordination within {dept.name}.",
                level_requirement="300L - 400L",
                min_cgpa=Decimal("3.20"),
                form_fee_naira=Decimal("4000.00"),
                display_order=1,
            )
            sec = ElectoralPosition.objects.create(
                election=dept_el,
                department=dept,
                title=f"{dept.name} General Secretary",
                description=f"Coordinate meetings, notices, and academic resources for {dept.name} students.",
                level_requirement="200L - 400L",
                min_cgpa=Decimal("3.00"),
                form_fee_naira=Decimal("3000.00"),
                display_order=2,
            )
            CandidateApplication.objects.create(
                position=pres,
                full_name=f"{dept.name.split()[0]} Lead Candidate",
                matric_number=f"UAT/{dept.slug[:3].upper()}/2023/101",
                department=dept,
                student_class="400L",
                cgpa=Decimal("4.12"),
                office_status="PAST",
                prior_office_details="200L Course Representative",
                reasons_to_apply=f"Strengthen practical study groups and alumni mentorship in {dept.name}.",
                accepted_rules=True,
                payment_method="BANK_TRANSFER",
                payment_reference=f"SEED-{uuid.uuid4().hex[:8].upper()}",
                amount_naira=pres.form_fee_naira,
                payment_status="PAID",
                paid_to_account="Zenith Bank Plc — Faculty of Basic and Applied Sciences (BASSA) UAT",
                screening_status="APPROVED",
            )
            CandidateApplication.objects.create(
                position=sec,
                full_name=f"{dept.name.split()[0]} Secretariat Candidate",
                matric_number=f"UAT/{dept.slug[:3].upper()}/2024/102",
                department=dept,
                student_class="300L",
                cgpa=Decimal("3.85"),
                office_status="NONE",
                prior_office_details="",
                reasons_to_apply=f"Maintain clear lecture notes and examination circulars for {dept.name}.",
                accepted_rules=True,
                payment_method="BANK_TRANSFER",
                payment_reference=f"SEED-{uuid.uuid4().hex[:8].upper()}",
                amount_naira=sec.form_fee_naira,
                payment_status="PAID",
                paid_to_account="Zenith Bank Plc — Faculty of Basic and Applied Sciences (BASSA) UAT",
                screening_status="APPROVED",
            )

        senate_el = Election.objects.create(
            title="2026/2027 BASSA Faculty Senate Election",
            slug="senate-election-2026-2027",
            election_type="SENATE",
            session_label="2026/2027",
            description="Elect Faculty Senators representing Basic & Applied Sciences in the Student Representative Assembly.",
            nominations_open=True,
            voting_open=True,
            show_results=False,
            display_order=3,
        )
        sen_pos = ElectoralPosition.objects.create(
            election=senate_el,
            title="Senior Faculty Senator",
            description="Represent the Faculty in legislative sessions and constitutional reviews.",
            level_requirement="300L - 400L",
            min_cgpa=Decimal("3.30"),
            form_fee_naira=Decimal("5000.00"),
            display_order=1,
        )
        CandidateApplication.objects.create(
            position=sen_pos,
            full_name="Inemo B. Dorgu",
            matric_number="UAT/CSC/2023/044",
            department=departments.get("computer-science"),
            student_class="400L",
            cgpa=Decimal("4.20"),
            office_status="PAST",
            prior_office_details="Faculty Parliament Clerk",
            reasons_to_apply="Defend student rights, constitutional clarity, and transparent fee reviews.",
            accepted_rules=True,
            payment_method="BANK_TRANSFER",
            payment_reference=f"SEED-{uuid.uuid4().hex[:8].upper()}",
            amount_naira=sen_pos.form_fee_naira,
            payment_status="PAID",
            paid_to_account="Zenith Bank Plc — Faculty of Basic and Applied Sciences (BASSA) UAT",
            screening_status="APPROVED",
        )

        rep_el = Election.objects.create(
            title="2026/2027 Level & Course Rep Election",
            slug="class-rep-election-2026-2027",
            election_type="CLASS_REP",
            session_label="2026/2027",
            description="Class and course representative nominations and voting across 100L to 400L.",
            nominations_open=True,
            voting_open=True,
            show_results=False,
            display_order=4,
        )
        for idx, lvl in enumerate(["100L", "200L", "300L", "400L"], start=1):
            rep_pos = ElectoralPosition.objects.create(
                election=rep_el,
                title=f"{lvl} Faculty Class Representative",
                description=f"Coordinate timetable updates and lecture liaison for {lvl} students.",
                level_requirement=lvl,
                min_cgpa=Decimal("2.50"),
                form_fee_naira=Decimal("2000.00"),
                display_order=idx,
            )
            CandidateApplication.objects.create(
                position=rep_pos,
                full_name=f"BASSA {lvl} Coordinator",
                matric_number=f"UAT/BAS/{2027 - idx}/00{idx}",
                department=departments.get("biotechnology") or departments.get("computer-science"),
                student_class=lvl,
                cgpa=Decimal("3.65"),
                office_status="NONE",
                prior_office_details="",
                reasons_to_apply=f"Keep every {lvl} student informed on practicals, continuous assessments, and portals.",
                accepted_rules=True,
                payment_method="BANK_TRANSFER",
                payment_reference=f"SEED-{uuid.uuid4().hex[:8].upper()}",
                amount_naira=rep_pos.form_fee_naira,
                payment_status="PAID",
                paid_to_account="Zenith Bank Plc — Faculty of Basic and Applied Sciences (BASSA) UAT",
                screening_status="APPROVED",
            )

        self.stdout.write(self.style.SUCCESS("Sample elections, positions, and candidates loaded."))
