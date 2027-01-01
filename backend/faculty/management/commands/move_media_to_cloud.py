"""Copies files that are still on this computer's disk to Cloudinary, under the same names."""
from pathlib import Path

from django.apps import apps
from django.conf import settings
from django.core.files.base import File
from django.core.management.base import BaseCommand
from django.db.models import FileField


class Command(BaseCommand):
    help = "Send files that the database names, and that are on this disk, to Cloudinary. Skips those already there."

    def handle(self, *args, **options):
        if not settings.CLOUDINARY_URL:
            self.stdout.write("Cloudinary is not set up, so there is nothing to do.")
            return
        sent, failed = 0, []
        for model in apps.get_models():
            for field in (f for f in model._meta.local_fields if isinstance(f, FileField)):
                names = model._base_manager.exclude(**{field.name: ""}).values_list(field.name, flat=True).distinct()
                for name in names:
                    path = Path(settings.MEDIA_ROOT) / name
                    if not path.is_file():
                        continue
                    try:
                        if field.storage.exists(name):
                            continue
                        with path.open("rb") as file:
                            field.storage._save(name, File(file))
                        sent += 1
                    except Exception as error:  # noqa: BLE001 - one bad file must not keep the rest back
                        failed.append(f"{name} ({type(error).__name__})")
        self.stdout.write(self.style.SUCCESS(f"Sent {sent} file(s) to Cloudinary."))
        if failed:
            self.stdout.write(self.style.ERROR(f"Could not send {len(failed)}: {', '.join(failed[:10])}"))
