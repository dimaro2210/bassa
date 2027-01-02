"""
Deleting an account for good, by its owner or a Super admin.

Everything the person posted goes with it. Votes already counted stay, without the
person, so a result never changes afterwards. While an election is on, the account of
someone who voted or stands in it stays too, or they could sign up and vote again.
"""
import logging
import secrets

from django.contrib.auth import get_user_model, logout
from django.core.cache import cache
from django.db import models, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from audit.models import record
from mailer.service import notify

from .access import SignedIn
from .notices import tell_super_admins
from .roles import admin_accounts
from .sessions import revoke_user_sessions

logger = logging.getLogger(__name__)
FORMER_VOTER = "former-voter-"


class CannotDelete(ValueError):
    """With a reason the person can act on."""


def _check(person) -> None:
    from elections.models import Election

    if admin_accounts().filter(pk=person.pk).exists():
        raise CannotDelete("An admin account cannot be deleted. A Super admin must remove the admin role first.")
    still_on = Election.objects.filter(Q(voting_open=True) | Q(nominations_open=True))
    if still_on.filter(Q(positions__votes__voter=person) | Q(positions__applications__applicant=person)).exists():
        raise CannotDelete("This account is part of an election that is still on. It can be deleted when the election closes.")


def _files_of(row) -> list:
    return [f for f in (getattr(row, field.name) for field in row._meta.fields if isinstance(field, models.FileField)) if f]


def delete_account(person, *, by) -> None:
    from elections.models import Vote
    from feedback.models import FeedbackSubmission
    from publications.models import OFFICIAL_TYPES, PublicPublication
    from scams.models import SafetyReport
    from showcase.models import CreativeProfile, StudentProject
    from support.models import HelpMessage

    _check(person)
    with transaction.atomic():
        record(by, "ACCOUNT_DELETED", person, after={"by": "owner" if by.pk == person.pk else "admin"})
        rows = [
            *PublicPublication.objects.filter(uploaded_by=person).exclude(publisher_type__in=OFFICIAL_TYPES),
            *StudentProject.objects.filter(submitted_by=person),
            *CreativeProfile.objects.filter(submitted_by=person),
        ]
        files = [f for row in rows for f in _files_of(row)]
        files += [f for post in rows if isinstance(post, PublicPublication) for photo in post.photos.all() for f in _files_of(photo)]
        if hasattr(person, "profile"):
            files += _files_of(person.profile)
        for row in rows:
            row.delete()
        # What they told BASSA stays as a case, without who they are.
        FeedbackSubmission.objects.filter(submitter=person).update(contact_name="", contact_email="")
        SafetyReport.objects.filter(submitter=person).update(contact_name="", contact_email="", contact_phone="")
        HelpMessage.objects.filter(user=person).update(name="Deleted account", email="")
        if Vote.objects.filter(voter=person).exists():
            nobody = get_user_model()(username=f"{FORMER_VOTER}{secrets.token_hex(8)}", is_active=False)
            nobody.set_unusable_password()
            nobody.save()
            Vote.objects.filter(voter=person).update(voter=nobody)
        revoke_user_sessions(person.pk)
        person.delete()
    for file in files:
        try:
            file.storage.delete(file.name)
        except Exception:  # noqa: BLE001 - the account is gone either way
            logger.exception("Could not delete a file of a deleted account")


def wrong_password(request) -> Response | None:
    """Asks for the password again before something that matters. Guesses count like those at sign-in."""
    from .views import LOGIN_LOCKED, LOGIN_MAX_FAILURES, _count_login_attempt, _login_key

    key = _login_key(request.user, request.user.get_username())
    if _count_login_attempt(key) > LOGIN_MAX_FAILURES:
        return Response({"detail": LOGIN_LOCKED}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    if not request.user.check_password(str(request.data.get("password", ""))):
        return Response({"detail": "That password is not right."}, status=status.HTTP_400_BAD_REQUEST)
    cache.delete(key)
    return None


@api_view(["POST"])
@permission_classes([SignedIn])
def delete_my_account(request):
    SessionAuthentication().enforce_csrf(request)
    if refused := wrong_password(request):
        return refused
    person = get_user_model().objects.get(pk=request.user.pk)
    name, email = person.get_full_name() or "Somebody", person.email
    try:
        delete_account(person, by=request.user)
    except CannotDelete as error:
        return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
    logout(request)
    tell_super_admins("ACCOUNT_DELETED", f"{name} deleted their account", "/super/students")
    notify("account_deleted", email, name=name.split()[0], when=timezone.localtime())
    return Response(status=status.HTTP_204_NO_CONTENT)
