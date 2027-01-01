"""
Public @names. Login usernames are built from matric numbers, so they are never
used here: a handle comes from the person's own name and can be changed.
"""
import re
import secrets
import unicodedata

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from .models import UserProfile

HANDLE = re.compile(r"[a-z0-9_]{3,30}")
# Names that could pass for the association or the people who run the site.
RESERVED = ("bassa", "admin", "official", "moderator", "electoral", "uatfbas", "support")
# The association's own @name. Official posts lead to this profile.
ASSOCIATION = "bassa"
ASSOCIATION_USERNAME = "bassa-official"
ASSOCIATION_BIO = "Official news and information from the Basic and Applied Sciences Students' Association."
ASSOCIATION_LOGO = "/images/bassa-logo.webp"


def association_account():
    """
    BASSA's own profile, made the first time it is needed. Nobody can sign in
    to it: it has no password and no email. Content managers speak through it
    by posting official information under their own accounts.
    """
    User = get_user_model()
    user, created = User.objects.get_or_create(username=ASSOCIATION_USERNAME, defaults={"first_name": "BASSA"})
    if created:
        user.set_unusable_password()
        user.save(update_fields=["password"])
    UserProfile.objects.get_or_create(user=user, defaults={"handle": ASSOCIATION, "bio": ASSOCIATION_BIO})
    return user


def avatar_link(request, profile) -> str | None:
    """A profile's photo, or the logo for BASSA itself."""
    if profile is None:
        return None
    path = profile.avatar.url if profile.avatar else ASSOCIATION_LOGO if profile.handle == ASSOCIATION else None
    return request.build_absolute_uri(path) if path and request else path


def _looks_official(handle: str) -> bool:
    plain = handle.replace("_", "")
    return any(word in plain for word in RESERVED)


def tidy_handle(text) -> str:
    return str(text or "").strip().lstrip("@").lower()


def handle_problem(handle: str, user=None) -> str | None:
    """Why this person cannot use this username, or None."""
    if not HANDLE.fullmatch(handle):
        return "Use 3 to 30 letters, numbers or underscores in your username."
    if _looks_official(handle):
        return "That username could be mistaken for an official account. Choose another."
    taken = UserProfile.objects.filter(handle=handle)
    if (taken.exclude(user=user) if user else taken).exists():
        return "That username is taken. Choose another."
    return None


def _from_name(user) -> str:
    plain = unicodedata.normalize("NFKD", user.get_full_name()).encode("ascii", "ignore").decode()
    base = re.sub(r"[^a-z0-9]+", "_", plain.lower()).strip("_")[:24].strip("_")
    return base if len(base) >= 3 and not _looks_official(base) else "member"


def ensure_handle(user) -> str:
    """This person's handle, made from their name the first time it is needed."""
    profile, _ = UserProfile.objects.get_or_create(user=user)
    if profile.handle:
        return profile.handle
    base = _from_name(user)
    candidate = base if base != "member" else f"member{secrets.randbelow(90000) + 10000}"
    while True:
        try:
            with transaction.atomic():
                UserProfile.objects.filter(pk=profile.pk, handle=None).update(handle=candidate)
            return UserProfile.objects.values_list("handle", flat=True).get(pk=profile.pk)
        except IntegrityError:  # someone else has it
            candidate = f"{base}{secrets.randbelow(9000) + 1000}"
