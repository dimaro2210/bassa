"""
Delete the invented content that earlier versions loaded.

    python manage.py remove_sample_data            # list what would go
    python manage.py remove_sample_data --confirm  # delete it

Only rows marked as samples, or still identical to what the seed commands
wrote, are touched. Anything a person added or rewrote is kept, and so are the
real departments, executives, past leaders and constitution.
"""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q

from blog.models import BlogPost
from elections.management.commands.seed_elections import SAMPLE_ACCOUNT_NUMBER, SAMPLE_ELECTION_SLUGS
from elections.models import CandidateApplication, Election, ElectionConfig, Vote
from faculty.management.commands import bootstrap_production as starter
from faculty.management.commands import seed
from faculty.models import (
    Announcement,
    ConstitutionVersion,
    Department,
    FacultyProfile,
    HistoryEvent,
    StaffMember,
)
from guides.models import Guide
from leadership.management.commands.seed_leaders import HOLDERS, PHILOSOPHY
from leadership.models import Alumnus, Leader, Tenure
from publications.models import PublicPublication
from scams.models import FeeSchedule
from showcase.models import CreativeProfile, StudentProject

SAMPLE_EMAIL_DOMAIN = "@example.edu.ng"
SAMPLE_PHONE = "+234 800 000 0000"


class Command(BaseCommand):
    help = "Delete invented sample content. Lists it only, unless --confirm is given."

    def add_arguments(self, parser):
        parser.add_argument("--confirm", action="store_true", help="Delete it instead of only listing it.")

    def handle(self, *args, **options):
        with transaction.atomic():
            counts = self._remove()
            if not options["confirm"]:
                transaction.set_rollback(True)
        verb = "Removed" if options["confirm"] else "Would remove"
        for label, count in counts.items():
            if count:
                self.stdout.write(f"{verb} {count} {label}")
        if not any(counts.values()):
            self.stdout.write("No sample content found.")
        elif not options["confirm"]:
            self.stdout.write("Nothing was changed. Run again with --confirm to delete.")

    def _remove(self) -> dict[str, int]:
        counts: dict[str, int] = {}

        def drop(label, queryset):
            counts[label] = queryset.count()
            queryset.delete()

        # Notifications come from publications.
        drop("sample publications (notifications)", PublicPublication.objects.filter(is_sample=True))
        drop("sample blog posts", BlogPost.objects.filter(is_sample=True))
        drop("sample guides", Guide.objects.filter(is_sample=True))
        drop("sample apps", StudentProject.objects.filter(is_sample=True))
        drop("sample creatives", CreativeProfile.objects.filter(is_sample=True))
        drop("sample alumni", Alumnus.objects.filter(is_sample=True))
        drop("sample fee schedules", FeeSchedule.objects.filter(is_sample=True))
        drop("invented staff", StaffMember.objects.filter(official_email__endswith=SAMPLE_EMAIL_DOMAIN))
        drop("invented history events", self._matching(HistoryEvent, "title", "description", [h[1:] for h in seed.HISTORY]))
        drop("sample constitutions", ConstitutionVersion.objects.filter(version_label="Sample edition", file=""))

        elections = [
            e
            for e in Election.objects.filter(slug__in=SAMPLE_ELECTION_SLUGS)
            if not Vote.objects.filter(position__election=e).exists()
            and not CandidateApplication.objects.filter(position__election=e, applicant__isnull=False).exists()
        ]
        titles = Q(pk__in=[])
        for election in elections:
            titles |= Q(title__startswith=f"{election.title}: ")
        drop("sample announcements", Announcement.objects.filter(
            Q(pk__in=self._matching(Announcement, "title", "body", [a[:2] for a in seed.ANNOUNCEMENTS])) | titles
        ))
        counts["sample elections"] = len(elections)
        Election.objects.filter(pk__in=[e.pk for e in elections]).delete()
        ElectionConfig.objects.filter(faculty_account_number=SAMPLE_ACCOUNT_NUMBER).update(
            faculty_bank_name="", faculty_account_name="", faculty_account_number=""
        )

        real = {row[2] for row in starter.PAST_TENURES} | {row[4] for row in starter.REAL_EXECUTIVES}
        invented = {name for row in HOLDERS for name in row if name} - real
        leaders = Leader.objects.filter(full_name__in=invented, phone="", whatsapp="", photo="")
        Tenure.objects.filter(leader__in=leaders, philosophy=PHILOSOPHY).delete()
        drop("invented leaders", leaders.filter(tenures__isnull=True))
        counts["invented quotes"] = (
            Tenure.objects.filter(philosophy__in=[PHILOSOPHY, *starter.GENERATED_QUOTES]).update(philosophy="")
            + Alumnus.objects.filter(advice__in=starter.GENERATED_QUOTES).update(advice="")
        )

        counts["placeholder department contacts"] = Department.objects.filter(
            contact_email__endswith=SAMPLE_EMAIL_DOMAIN
        ).update(contact_email="")
        Department.objects.filter(contact_phone=SAMPLE_PHONE).update(contact_phone="")
        for dept in Department.objects.filter(overview__contains="offers rigorous teaching, hands-on"):
            dept.overview = dept.short_description
            dept.save(update_fields=["overview"])

        counts["placeholder About texts"] = 0
        for profile in FacultyProfile.objects.all():
            changed = [f for f, text in seed.PROFILE_TEXT.items() if getattr(profile, f) == text]
            for field in changed:
                setattr(profile, field, "")
            if changed:
                profile.save(update_fields=changed)
            counts["placeholder About texts"] += len(changed)

        owner = get_user_model().objects.filter(username="bassa-guides", last_login__isnull=True).first()
        if owner and not owner.has_usable_password() and not Guide.objects.filter(owner=owner).exists():
            owner.delete()
        return counts

    @staticmethod
    def _matching(model, first, second, pairs):
        query = Q(pk__in=[])
        for a, b in pairs:
            query |= Q(**{first: a, second: b})
        return model.objects.filter(query)
