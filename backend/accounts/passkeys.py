"""
Sign-in with a fingerprint, a face or the screen lock (passkeys, also called WebAuthn).

Turning it on needs the password, so someone who finds a phone signed in cannot add
themselves. Each question is used once and for a few minutes only. Passkeys belong to
the site's address: if the site moves to a new one, people turn it on again there.
"""
import json
import re
import time

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.exceptions import WebAuthnException
from webauthn.helpers.structs import (
    AuthenticatorAttachment,
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from audit.models import record
from mailer.service import notify

from .access import Public, SignedIn
from .models import Passkey

MOST = 10
GOOD_FOR = 300  # seconds
FAILED = "That did not work. Try again, or use your password."
# The ways a bad answer from a browser can fail to be read.
UNREADABLE = (WebAuthnException, ValueError, KeyError, TypeError, AttributeError)


def _site(request) -> tuple[str, str]:
    """(name, address) of this site. get_host() refuses hosts that are not ours."""
    host = request.get_host()
    return host.rsplit(":", 1)[0] if re.search(r":\d+$", host) else host, f"{request.scheme}://{host}"


def _ask(request, purpose: str, challenge: bytes) -> None:
    request.session[f"passkey_{purpose}"] = {"challenge": bytes_to_base64url(challenge), "at": time.time()}


def _asked(request, purpose: str) -> bytes | None:
    """The question we asked this browser. Taken away as it is read, so an answer works once."""
    question = request.session.pop(f"passkey_{purpose}", None)
    if not question or time.time() - question["at"] > GOOD_FOR:
        return None
    return base64url_to_bytes(question["challenge"])


def _device(request) -> str:
    agent = request.META.get("HTTP_USER_AGENT", "")
    for sign, name in (("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android phone"), ("Windows", "Windows computer"), ("Mac", "Mac")):
        if sign in agent:
            return name
    return "Device"


def _describe(passkey: Passkey) -> dict:
    return {
        "id": passkey.pk,
        "device": passkey.device,
        "created_at": passkey.created_at,
        "last_used_at": passkey.last_used_at,
    }


@api_view(["GET"])
@permission_classes([SignedIn])
def my_passkeys(request):
    return Response({"results": [_describe(p) for p in request.user.passkeys.all()]})


@api_view(["DELETE"])
@permission_classes([SignedIn])
def remove_passkey(request, pk: int):
    get_object_or_404(Passkey, pk=pk, user=request.user).delete()
    record(request.user, "PASSKEY_REMOVED", request.user)
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@permission_classes([SignedIn])
def start_adding(request):
    # Guesses are counted per account, like those on the sign-in page.
    from .views import LOGIN_LOCKED, LOGIN_MAX_FAILURES, _count_login_attempt, _login_key
    from django.core.cache import cache

    user = request.user
    key = _login_key(user, user.get_username())
    if _count_login_attempt(key) > LOGIN_MAX_FAILURES:
        return Response({"detail": LOGIN_LOCKED}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    if not user.check_password(str(request.data.get("password", ""))):
        return Response({"detail": "That password is not right."}, status=status.HTTP_400_BAD_REQUEST)
    cache.delete(key)
    mine = list(user.passkeys.all())
    if len(mine) >= MOST:
        return Response({"detail": f"You can have {MOST} devices. Remove one first."}, status=status.HTTP_400_BAD_REQUEST)

    options = generate_registration_options(
        rp_id=_site(request)[0],
        rp_name="BASSA",
        user_id=f"bassa-{user.pk}".encode(),
        user_name=user.email or "BASSA account",
        user_display_name=user.get_full_name().strip() or "BASSA account",
        exclude_credentials=[PublicKeyCredentialDescriptor(id=base64url_to_bytes(p.credential_id)) for p in mine],
        authenticator_selection=AuthenticatorSelectionCriteria(
            authenticator_attachment=AuthenticatorAttachment.PLATFORM,
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
    )
    _ask(request, "add", options.challenge)
    return Response(json.loads(options_to_json(options)))


@api_view(["POST"])
@permission_classes([SignedIn])
def finish_adding(request):
    challenge = _asked(request, "add")
    if challenge is None:
        return Response({"detail": "That took too long. Try again."}, status=status.HTTP_400_BAD_REQUEST)
    name, address = _site(request)
    try:
        answer = verify_registration_response(
            credential=request.data.get("credential"),
            expected_challenge=challenge,
            expected_rp_id=name,
            expected_origin=address,
            require_user_verification=True,
        )
        with transaction.atomic():
            passkey = Passkey.objects.create(
                user=request.user,
                credential_id=bytes_to_base64url(answer.credential_id),
                public_key=answer.credential_public_key,
                sign_count=answer.sign_count,
                device=_device(request),
            )
    except IntegrityError:
        return Response({"detail": "This device is already set up."}, status=status.HTTP_400_BAD_REQUEST)
    except UNREADABLE:
        return Response({"detail": "That did not work. Try again."}, status=status.HTTP_400_BAD_REQUEST)
    record(request.user, "PASSKEY_ADDED", request.user)
    notify("passkey_added", request.user.email, when=timezone.localtime(), device=passkey.device)
    return Response(_describe(passkey), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([Public])
def start_login(request):
    """Names nobody: the device itself offers the accounts it has keys for."""
    SessionAuthentication().enforce_csrf(request)
    options = generate_authentication_options(rp_id=_site(request)[0], user_verification=UserVerificationRequirement.REQUIRED)
    _ask(request, "login", options.challenge)
    return Response(json.loads(options_to_json(options)))


@api_view(["POST"])
@permission_classes([Public])
def finish_login(request):
    from .views import finish_sign_in

    SessionAuthentication().enforce_csrf(request)
    challenge = _asked(request, "login")
    credential = request.data.get("credential")
    if challenge is None or not isinstance(credential, dict):
        return Response({"detail": FAILED}, status=status.HTTP_400_BAD_REQUEST)
    passkey = (
        Passkey.objects.select_related("user")
        .filter(credential_id=str(credential.get("id", "")).rstrip("="), user__is_active=True)
        .first()
    )
    if passkey is None:
        return Response(
            {"detail": "This device is not set up for a BASSA account. Use your password, then turn it on in Settings."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    name, address = _site(request)
    try:
        answer = verify_authentication_response(
            credential=credential,
            expected_challenge=challenge,
            expected_rp_id=name,
            expected_origin=address,
            credential_public_key=bytes(passkey.public_key),
            credential_current_sign_count=passkey.sign_count,
            require_user_verification=True,
        )
    except UNREADABLE:
        return Response({"detail": FAILED}, status=status.HTTP_400_BAD_REQUEST)
    Passkey.objects.filter(pk=passkey.pk).update(sign_count=answer.new_sign_count, last_used_at=timezone.now())
    user = get_user_model().objects.get(pk=passkey.user_id)
    user.backend = settings.AUTHENTICATION_BACKENDS[0]
    return finish_sign_in(request, user)
