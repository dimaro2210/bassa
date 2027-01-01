"""Existing members get a public @name from their own name, never from their matric number."""
import re
import secrets
import unicodedata

from django.conf import settings
from django.db import migrations


def forwards(apps, schema_editor):
    User = apps.get_model(*settings.AUTH_USER_MODEL.split("."))
    UserProfile = apps.get_model("accounts", "UserProfile")
    taken = set(UserProfile.objects.exclude(handle=None).values_list("handle", flat=True))
    for user in User.objects.all().iterator():
        profile, _ = UserProfile.objects.get_or_create(user=user)
        if profile.handle:
            continue
        name = unicodedata.normalize("NFKD", f"{user.first_name} {user.last_name}").encode("ascii", "ignore").decode()
        base = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:24].strip("_")
        plain = base.replace("_", "")
        if len(base) < 3 or any(w in plain for w in ("bassa", "admin", "official", "moderator", "electoral", "uatfbas", "support")):
            base = "member"
        handle = base if base != "member" else f"member{secrets.randbelow(90000) + 10000}"
        while handle in taken:
            handle = f"{base}{secrets.randbelow(90000) + 10000}"
        taken.add(handle)
        profile.handle = handle
        profile.save(update_fields=["handle"])


class Migration(migrations.Migration):
    dependencies = [("accounts", "0009_profile_handle")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
