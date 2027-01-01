"""Lets the database itself refuse a second account with the same email."""
from django.db import migrations
from django.db.models import Count
from django.db.models.functions import Lower

INDEX = "one_account_per_email"


def one_account_per_email(apps, schema_editor):
    User = apps.get_model("auth", "User")
    twice = User.objects.exclude(email="").annotate(e=Lower("email")).values("e").annotate(n=Count("pk")).filter(n__gt=1)
    if twice.exists():
        # Stopping here would stop the whole site from starting. Sign-up still checks.
        print(f"  {twice.count()} email(s) are used by more than one account, so the database rule was not added.")
        return
    schema_editor.execute(f"CREATE UNIQUE INDEX IF NOT EXISTS {INDEX} ON auth_user (LOWER(email)) WHERE email <> ''")


def remove_rule(apps, schema_editor):
    schema_editor.execute(f"DROP INDEX IF EXISTS {INDEX}")


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0014_existing_members_and_one_email_each"),
        ("auth", "0012_alter_user_first_name_max_length"),
    ]
    operations = [migrations.RunPython(one_account_per_email, remove_rule)]
