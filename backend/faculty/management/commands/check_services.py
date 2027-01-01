"""Says in plain words whether photo storage and Redis are connected and working."""
import secrets
from io import BytesIO

from django.conf import settings
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image

from config.cloudinary_storage import CloudinaryStorage


class Command(BaseCommand):
    help = "Check Cloudinary (also LIVE_CLOUDINARY_URL from a laptop) and Redis. Leaves nothing behind."

    def handle(self, *args, **options):
        self._cloudinary()
        self._redis()
        if settings.EMAIL_BACKEND == "config.no_email.EmailNotSetUp":
            self.stdout.write(self.style.ERROR("Email: NOT set up, so nobody can sign up. Set EMAIL_HOST, EMAIL_HOST_USER and EMAIL_HOST_PASSWORD."))
        else:
            self.stdout.write("Email: settings are present.")

    def _cloudinary(self):
        if not settings.CLOUDINARY_URL:
            settings.CLOUDINARY_URL = settings.LIVE_CLOUDINARY_URL
        if not settings.CLOUDINARY_URL:
            return self.stdout.write("Photos: kept on this server's own disk. CLOUDINARY_URL is not set.")
        picture = BytesIO()
        Image.new("RGB", (8, 8), "green").save(picture, "PNG")
        try:
            for private, name, data in ((False, "check/photo.png", picture.getvalue()), (True, "check/paper.pdf", b"%PDF-1.4 check")):
                storage = CloudinaryStorage(private=private)
                name = storage.get_available_name(name)
                storage._save(name, ContentFile(data))
                try:
                    if not storage.exists(name):
                        raise RuntimeError("a test file was sent but could not be found again")
                    with storage.open(name) as file:
                        if private and file.read() != data:
                            raise RuntimeError("a private test file came back changed")
                finally:
                    storage.delete(name)
        except Exception as error:  # noqa: BLE001 - reported, and must never stop the site from starting
            return self.stdout.write(self.style.ERROR(f"Photos: Cloudinary is NOT working. {self._safe(error)}"))
        self.stdout.write(self.style.SUCCESS("Photos: Cloudinary is connected. Public and private files work."))

    def _redis(self):
        if not settings.REDIS_URL:
            return self.stdout.write("Cache: each server process keeps its own. REDIS_URL is not set.")
        key, value = f"bassa:check:{secrets.token_hex(4)}", secrets.token_hex(4)
        try:
            store = cache._redis  # past the safety net, which would hide a failure
            store.set(key, value, 30)
            if store.get(key) != value:
                raise RuntimeError("a test value was lost")
            store.delete(key)
        except Exception as error:  # noqa: BLE001
            return self.stdout.write(self.style.ERROR(f"Cache: Redis is NOT working. {self._safe(error)}"))
        self.stdout.write(self.style.SUCCESS("Cache: Redis is connected."))

    @staticmethod
    def _safe(error: Exception) -> str:
        """The reason, without any password or key that is part of an address."""
        text = f"{type(error).__name__}: {error}"
        for address in (settings.CLOUDINARY_URL, settings.REDIS_URL):
            for part in address.replace("://", ":").replace("@", ":").split(":")[1:]:
                if len(part) > 5:
                    text = text.replace(part, "***")
        return text[:300]
