"""
Public @names. Login usernames are built from matric numbers, so they are never
used here: a handle comes from the person's own name and can be changed.
"""
import re
import secrets
import unicodedata

from django.db import IntegrityError, transaction

from .models import UserProfile

HANDLE = re.compile(r"[a-z0-9_]{3,30}")
# Names that could pass for the association or the people who run the site.
RESERVED = ("bassa", "admin", "official", "moderator", "electoral", "uatfbas", "support")
# Mentions the association itself.
ASSOCIATION = "bassa"


def _looks_official(handle: str) -> bool:
    plain = handle.replace("_", "")
    return any(word in plain for word in RESERVED)


def handle_problem(handle: str, user) -> str | None:
    """Why this person cannot use this handle, or None."""
    if not HANDLE.fullmatch(handle):
        return "Use 3 to 30 letters, numbers or underscores for your @name."
    if _looks_official(handle):
        return "That @name could be mistaken for an official account. Choose another."
    if UserProfile.objects.filter(handle=handle).exclude(user=user).exists():
        return "That @name is taken. Choose another."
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
