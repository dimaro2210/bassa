"""
Four admin roles, separate from Django admin.

Editors become Creative Admins. Moderators become Creative and Alert Admins,
which is what they could already do. Only the technical team's superusers keep
access to Django admin.
"""
from django.conf import settings
from django.db import migrations

MOVES = {"Editor": ["Creative Admin"], "Moderator": ["Creative Admin", "Alert Admin"]}


def forwards(apps, schema_editor):
    User = apps.get_model(*settings.AUTH_USER_MODEL.split("."))
    Group = apps.get_model("auth", "Group")
    for old_name, new_names in MOVES.items():
        old = Group.objects.filter(name=old_name).first()
        if old is None:
            continue
        for user in old.user_set.filter(is_staff=True):
            user.groups.add(*[Group.objects.get_or_create(name=name)[0] for name in new_names])
        old.delete()
    User.objects.filter(is_staff=True, is_superuser=False).update(is_staff=False)


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0007_account_activity"),
        ("auth", "0012_alter_user_first_name_max_length"),
    ]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
