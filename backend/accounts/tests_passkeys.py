import hashlib
import json
from unittest.mock import patch

import cbor2
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient
from webauthn.helpers import bytes_to_base64url as b64

from .models import Passkey

User = get_user_model()


class Phone:
    """Answers like a phone's fingerprint reader."""

    def __init__(self, site="testserver", address="http://testserver", checked=True):
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.id = hashlib.sha256(str(id(self)).encode()).digest()
        self.site, self.address, self.checked, self.count = site, address, checked, 0

    def _start(self, kind, challenge, extra_flags=0):
        self.count += 1
        flags = 0x01 | (0x04 if self.checked else 0) | extra_flags
        data = hashlib.sha256(self.site.encode()).digest() + bytes([flags]) + self.count.to_bytes(4, "big")
        client = json.dumps({"type": kind, "challenge": challenge, "origin": self.address}).encode()
        return data, client

    def _answer(self, **response):
        return {"id": b64(self.id), "rawId": b64(self.id), "type": "public-key", "response": {k: b64(v) for k, v in response.items()}}

    def register(self, options):
        data, client = self._start("webauthn.create", options["challenge"], 0x40)
        spot = self.key.public_key().public_numbers()
        cose = cbor2.dumps({1: 2, 3: -7, -1: 1, -2: spot.x.to_bytes(32, "big"), -3: spot.y.to_bytes(32, "big")})
        data += bytes(16) + len(self.id).to_bytes(2, "big") + self.id + cose
        return self._answer(
            clientDataJSON=client, attestationObject=cbor2.dumps({"fmt": "none", "attStmt": {}, "authData": data})
        )

    def sign_in(self, options):
        data, client = self._start("webauthn.get", options["challenge"])
        signature = self.key.sign(data + hashlib.sha256(client).digest(), ec.ECDSA(hashes.SHA256()))
        return self._answer(clientDataJSON=client, authenticatorData=data, signature=signature)


class PasskeyTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user("ada", "ada@example.com", "Right-pass-1", first_name="Ada")
        self.mine = APIClient(HTTP_USER_AGENT="Mozilla/5.0 (Linux; Android 14)")
        self.mine.force_login(self.user)

    def post(self, client, address, **data):
        return client.post(f"/api/auth/{address}/", data, format="json")

    def set_up(self, phone):
        options = self.post(self.mine, "passkeys/add", password="Right-pass-1").json()
        return self.post(self.mine, "passkeys/add/finish", credential=phone.register(options))

    def enter(self, phone, client=None):
        client = client or APIClient()
        options = self.post(client, "passkey-login/start").json()
        return self.post(client, "passkey-login/finish", credential=phone.sign_in(options))

    def test_turn_on_then_sign_in(self):
        phone = Phone()
        with patch("accounts.passkeys.notify") as email:
            added = self.set_up(phone)
        self.assertEqual(added.status_code, 201, added.content)
        self.assertEqual(added.json()["device"], "Android phone")
        self.assertEqual(email.call_args.args[:2], ("passkey_added", "ada@example.com"))
        client = APIClient()
        response = self.enter(phone, client)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertTrue(client.get("/api/auth/me/").json()["authenticated"])
        self.assertIsNotNone(Passkey.objects.get().last_used_at)

    def test_turning_it_on_needs_the_password(self):
        self.assertEqual(self.post(self.mine, "passkeys/add", password="wrong").status_code, 400)
        self.assertEqual(self.post(self.mine, "passkeys/add/finish", credential=Phone().register({"challenge": b64(b"x" * 32)})).status_code, 400)
        for _ in range(12):
            last = self.post(self.mine, "passkeys/add", password="wrong")
        self.assertEqual(last.status_code, 429)
        self.assertFalse(Passkey.objects.exists())

    def test_wrong_phones_are_refused(self):
        phone = Phone()
        self.set_up(phone)
        self.assertEqual(self.enter(Phone()).status_code, 400, "a phone we do not know")
        thief = Phone()
        thief.id = phone.id
        self.assertEqual(self.enter(thief).status_code, 400, "the right name, the wrong key")
        phone.checked = False
        self.assertEqual(self.enter(phone).status_code, 400, "no fingerprint was given")
        phone.checked, phone.address = True, "https://bassa-login.example"
        self.assertEqual(self.enter(phone).status_code, 400, "the answer was made for a copy of the site")

    def test_an_answer_works_once_and_not_for_long(self):
        phone = Phone()
        self.set_up(phone)
        client = APIClient()
        answer = phone.sign_in(self.post(client, "passkey-login/start").json())
        self.assertEqual(self.post(client, "passkey-login/finish", credential=answer).status_code, 200)
        self.assertEqual(self.post(client, "passkey-login/finish", credential=answer).status_code, 400)
        options = self.post(client, "passkey-login/start").json()
        with patch("accounts.passkeys.GOOD_FOR", -1):
            self.assertEqual(self.post(client, "passkey-login/finish", credential=phone.sign_in(options)).status_code, 400)

    def test_rubbish_is_refused_politely(self):
        for rubbish in (None, "x", [], {}, {"id": 5}, {"id": "a", "response": {}}):
            client = APIClient()
            self.post(client, "passkey-login/start")
            self.assertEqual(self.post(client, "passkey-login/finish", credential=rubbish).status_code, 400)
            self.post(self.mine, "passkeys/add", password="Right-pass-1")
            self.assertEqual(self.post(self.mine, "passkeys/add/finish", credential=rubbish).status_code, 400)

    def test_a_suspended_account_stays_out(self):
        phone = Phone()
        self.set_up(phone)
        User.objects.update(is_active=False)
        self.assertEqual(self.enter(phone).status_code, 400)

    def test_removing_is_only_for_your_own(self):
        phone = Phone()
        pk = self.set_up(phone).json()["id"]
        other = APIClient()
        other.force_login(User.objects.create_user("obi", "obi@example.com", "x"))
        self.assertEqual(other.get("/api/auth/passkeys/").json()["results"], [])
        self.assertEqual(other.delete(f"/api/auth/passkeys/{pk}/").status_code, 404)
        self.assertEqual(self.mine.delete(f"/api/auth/passkeys/{pk}/").status_code, 204)
        self.assertEqual(self.enter(phone).status_code, 400)

    def test_the_same_phone_twice(self):
        phone = Phone()
        self.assertEqual(self.set_up(phone).status_code, 201)
        self.assertEqual(self.set_up(phone).status_code, 400)
        self.assertEqual(Passkey.objects.count(), 1)

    def test_signing_in_needs_our_own_page(self):
        strict = APIClient(enforce_csrf_checks=True)
        self.assertEqual(self.post(strict, "passkey-login/start").status_code, 403)
        self.assertEqual(self.post(strict, "passkey-login/finish", credential={}).status_code, 403)

    def test_a_forgotten_password_reset_removes_them(self):
        phone = Phone()
        self.set_up(phone)
        with patch("accounts.views._verify_otp", return_value=(True, "")):
            done = self.post(APIClient(), "reset-password", identifier="ada@example.com", code="123456", new_password="Brand-new-pass-9")
        self.assertEqual(done.status_code, 200, done.content)
        self.assertEqual(self.enter(phone).status_code, 400)
