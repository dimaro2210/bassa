"""Whether photo storage, the cache and email really work, in plain words."""
import secrets
from io import BytesIO

from django.conf import settings
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.core.mail import get_connection
from PIL import Image

OK, OFF, BROKEN = "ok", "off", "broken"


def _safe(error: Exception) -> str:
    """The reason, without any password or key that is part of an address."""
    text = f"{type(error).__name__}: {error}"
    for address in (settings.CLOUDINARY_URL, settings.REDIS_URL, f"x:{settings.EMAIL_HOST_PASSWORD}"):
        for part in address.replace("://", ":").replace("@", ":").split(":")[1:]:
            if len(part) > 5:
                text = text.replace(part, "***")
    return text[:300]


def _cloudinary_reason(error: Exception) -> str:
    said = str(error).lower()
    if "invalid signature" in said and "api" not in said.split("invalid signature")[0]:
        return "The API secret is wrong. Copy the real secret, not the stars or the placeholder."
    if "api_key" in said or "api key" in said:
        return "The API key, the number before the colon, is wrong."
    if "signature" in said:
        return "The API secret is wrong. Copy the real secret, not the stars or the placeholder."
    if "cloud_name" in said or "cloud name" in said:
        return "The cloud name, after the @, is wrong."
    return _safe(error)


def _cloudinary_used() -> str:
    """How much of the month's free amount is gone. Videos use it fastest."""
    try:
        import cloudinary.api

        percent = float(cloudinary.api.usage(timeout=15)["credits"]["used_percent"])
    except Exception:  # noqa: BLE001 - nice to know, not needed
        return ""
    return f" {percent:.0f}% of this month's Cloudinary amount is used." + (" Plan to move videos or upgrade soon." if percent >= 70 else "")


def cloudinary_status() -> tuple[str, str]:
    if settings.CLOUDINARY_PROBLEM:
        return BROKEN, f"Cloudinary refused the key, so photos are kept on this server's disk. {settings.CLOUDINARY_PROBLEM}"
    if not settings.CLOUDINARY_URL:
        return OFF, "Photos are kept on this server's own disk. CLOUDINARY_URL is not set."
    from .cloudinary_storage import CloudinaryStorage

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
        return BROKEN, _cloudinary_reason(error)
    return OK, f"Photos and videos are saved on Cloudinary. Public and private files work.{_cloudinary_used()}"


def redis_status() -> tuple[str, str]:
    if not settings.REDIS_URL:
        return OFF, "The server keeps its own cache. REDIS_URL is not set."
    key, value = f"bassa:check:{secrets.token_hex(4)}", secrets.token_hex(4)
    try:
        store = cache._redis  # past the safety net, which would hide a failure
        store.set(key, value, 30)
        if store.get(key) != value:
            raise RuntimeError("a test value was lost")
        store.delete(key)
    except Exception as error:  # noqa: BLE001
        return BROKEN, f"Redis is not answering. {_safe(error)}"
    return OK, "Redis is connected."


def _brevo_status() -> tuple[str, str]:
    from .brevo_email import BrevoError, ask, sender

    try:
        account = ask("/account")
        address = sender()["email"]
        if account.get("relay", {}).get("enabled") is False:
            return BROKEN, "Brevo has not switched on sending for this account yet. Look for a message from Brevo, or ask its support to activate transactional email."
        return OK, f"Email works. Sent from {address}."
    except BrevoError as error:
        if "ip address" in str(error).lower():
            return BROKEN, "Brevo blocks this server. In Brevo, open Security, then Authorized IPs, and turn off blocking of unknown addresses."
        if error.status in (401, 403):
            said = str(error).replace(settings.BREVO_API_KEY, "***")
            kind = "an API key" if settings.BREVO_API_KEY.startswith("xkeysib-") else "not an API key, which starts with xkeysib-"
            return BROKEN, f'Brevo refused the key in BREVO_API_KEY, which is {kind}. Brevo said: "{said}"'
        if error.status == 0:
            return BROKEN, "Brevo has no sender yet. Add your email under Senders there, and confirm it."
        return BROKEN, _safe(error)
    except OSError:
        return BROKEN, "Brevo could not be reached."


def email_status() -> tuple[str, str]:
    if settings.EMAIL_BACKEND == "config.no_email.EmailNotSetUp":
        return BROKEN, "Email is not set up, so nobody can sign up. Set BREVO_API_KEY."
    if settings.EMAIL_BACKEND == "config.brevo_email.BrevoEmail":
        return _brevo_status()
    if not settings.EMAIL_BACKEND.endswith("smtp.EmailBackend"):
        return OFF, "Emails are not really sent here."
    try:
        connection = get_connection()
        connection.open()  # signs in to the mail server, and sends nothing
        connection.close()
    except Exception as error:  # noqa: BLE001
        kind = type(error).__name__
        if kind == "SMTPAuthenticationError":
            return BROKEN, "The mail server refused the address or app password."
        if isinstance(error, (TimeoutError, OSError)) and not kind.startswith("SMTP"):
            return BROKEN, "The mail server could not be reached. Free hosting plans block it. Use BREVO_API_KEY instead."
        return BROKEN, _safe(error)
    return OK, "Email works."


def all_statuses() -> list[dict]:
    return [
        {"name": name, "state": state, "text": text}
        for name, (state, text) in (
            ("Photos", cloudinary_status()), ("Email", email_status()), ("Cache", redis_status()),
        )
    ]
