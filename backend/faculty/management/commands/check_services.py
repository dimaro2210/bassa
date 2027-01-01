"""Says in plain words whether photo storage, email and Redis are connected and working."""
from django.conf import settings
from django.core.management.base import BaseCommand

from config.services import BROKEN, OK, all_statuses


class Command(BaseCommand):
    help = "Check Cloudinary (also LIVE_CLOUDINARY_URL from a laptop), email and Redis. Leaves nothing behind."

    def handle(self, *args, **options):
        if not settings.CLOUDINARY_URL:
            settings.CLOUDINARY_URL = settings.LIVE_CLOUDINARY_URL
        for service in all_statuses():
            line = f"{service['name']}: {service['text']}"
            style = {OK: self.style.SUCCESS, BROKEN: self.style.ERROR}.get(service["state"], str)
            self.stdout.write(style(line))
