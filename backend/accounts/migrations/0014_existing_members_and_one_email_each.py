"""Gives today's accounts a membership status."""
from django.db import migrations


def set_memberships(apps, schema_editor):
    User = apps.get_model("auth", "User")
    Membership = apps.get_model("accounts", "Membership")
    StudentProfile = apps.get_model("accounts", "StudentProfile")
    StudentRecord = apps.get_model("accounts", "StudentRecord")
    listed = {r.matric_number: r.email.lower() for r in StudentRecord.objects.exclude(email="")}
    rows = {}
    for student in StudentProfile.objects.select_related("user"):
        email = student.user.email.lower()
        # Only a confirmed email that is on the official list proves it. The rest are checked by an admin.
        proved = student.email_verified and email and listed.get(student.matric_number) == email
        rows[student.user_id] = Membership(
            user_id=student.user_id,
            claimed_matric=student.matric_number,
            status="VERIFIED_BASSA_MEMBER" if proved else "PENDING_REVIEW",
            method="STUDENT_LIST" if proved else "",
            requested_at=student.created_at,
            decided_at=student.created_at if proved else None,
        )
    for user in User.objects.filter(groups__name="Alumni").exclude(pk__in=rows):
        rows[user.pk] = Membership(user_id=user.pk, status="ALUMNI")
    Membership.objects.bulk_create(rows.values())


class Migration(migrations.Migration):
    dependencies = [("accounts", "0013_membership_and_signup")]
    operations = [migrations.RunPython(set_memberships, migrations.RunPython.noop)]
