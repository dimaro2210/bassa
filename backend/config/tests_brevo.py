import io
import json
import urllib.error
from unittest.mock import patch

from django.core.cache import cache
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import EmailCode
from mailer.service import send

from . import brevo_email, services


class Brevo:
    """Stands in for Brevo's server."""

    def __init__(self, senders=({"email": "off@example.com", "active": False}, {"email": "bassa@example.com", "active": True}), refuse=None, relay=True):
        self.senders, self.refuse, self.relay, self.sent = list(senders), refuse, relay, []

    def __call__(self, request, timeout):
        if self.refuse:
            raise urllib.error.HTTPError(request.full_url, self.refuse[0], "", {}, io.BytesIO(json.dumps({"message": self.refuse[1]}).encode()))
        assert request.get_header("Api-key") == "key-1"
        if request.full_url.endswith("/smtp/email"):
            self.sent.append(json.loads(request.data))
        return io.BytesIO(json.dumps({"senders": self.senders, "relay": {"enabled": self.relay}}).encode())


SET = {"EMAIL_BACKEND": "config.brevo_email.BrevoEmail", "BREVO_API_KEY": "key-1", "EMAIL_FROM_CHOSEN": False, "SITE_URL": "https://site.example"}


@override_settings(**SET)
class BrevoTests(SimpleTestCase):
    def setUp(self):
        brevo_email._sender = None
        self.addCleanup(setattr, brevo_email, "_sender", None)

    def with_server(self, server):
        patcher = patch("urllib.request.urlopen", server)
        patcher.start()
        self.addCleanup(patcher.stop)
        return server

    def test_a_code_goes_out_from_the_confirmed_sender(self):
        server = self.with_server(Brevo())
        self.assertEqual(send("verify_email", "a@example.com", "b@example.com", name="there", code="123456", minutes=15), 2)
        self.assertEqual([m["to"] for m in server.sent], [[{"email": "a@example.com"}], [{"email": "b@example.com"}]])
        first = server.sent[0]
        self.assertEqual(first["sender"], {"name": "BASSA", "email": "bassa@example.com"})
        self.assertIn("https://site.example/images/icon-192.png", first["htmlContent"])
        self.assertNotIn("cid:", first["htmlContent"])
        self.assertNotIn("textContent", first)

    @override_settings(EMAIL_FROM_CHOSEN=True, DEFAULT_FROM_EMAIL="BASSA Office <office@example.com>")
    def test_a_chosen_sender_is_used(self):
        server = self.with_server(Brevo())
        send("verify_email", "a@example.com", name="there", code="123456", minutes=15)
        self.assertEqual(server.sent[0]["sender"], {"name": "BASSA Office", "email": "office@example.com"})

    def test_the_connections_page_says_what_is_wrong(self):
        for server, state, words in (
            (Brevo(), "ok", "bassa@example.com"),
            (Brevo(senders=[]), "broken", "confirm"),
            (Brevo(refuse=(401, "Key not found")), "broken", 'Brevo said: "Key not found"'),
            (Brevo(relay=False), "broken", "not switched on"),
            (Brevo(refuse=(401, "unrecognised IP address 1.2.3.4")), "broken", "Authorized IPs"),
        ):
            brevo_email._sender = None
            with patch("urllib.request.urlopen", server):
                found, text = services.email_status()
            self.assertEqual(found, state, text)
            self.assertIn(words, text)
            self.assertNotIn("key-1", text)


@override_settings(EMAIL_BACKEND="config.no_email.EmailNotSetUp")
class SignUpWithoutEmailTests(TestCase):
    def test_people_are_told_it_is_not_their_address(self):
        cache.clear()
        response = APIClient().post("/api/auth/signup/start/", {"email": "a@example.com"}, format="json")
        self.assertEqual(response.status_code, 503)
        self.assertIn("our side", response.json()["detail"])
        self.assertFalse(EmailCode.objects.exists())
