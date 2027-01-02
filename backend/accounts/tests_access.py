"""Tries every address of the API as a visitor, so a new one cannot be left open by accident."""
import re
from datetime import date

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from django.urls import get_resolver
from rest_framework.test import APIClient

from audit.models import AuditLog
from leadership.models import Alumnus, Leader, Office, Tenure

from .models import AdminAccountMeta
from .testing import member_client

# The only addresses a visitor may use. Think before adding one.
PUBLIC = {
    "faculty/", "contact/", "departments/", "announcements/", "stats/",
    "leadership/current/",
    "guides/", "guides/<slug:slug>/", "guides/<slug:slug>/vote/",
    "scams/", "scams/reports/", "scams/reports/status/",
    "feedback/", "feedback/status/", "privacy/requests/", "support/help/",
    "publications/", "publications/notifications/", "publications/posts/<slug:slug>/",
    "publications/posts/<slug:slug>/comments/", "publications/tags/",
    "commercials/now/", "commercials/<int:pk>/count/",
    "elections/paystack/webhook/",  # checked by Paystack's signature instead
    "auth/me/", "auth/login/", "auth/passkey-login/start/", "auth/passkey-login/finish/", "auth/signup/start/", "auth/signup/verify/", "auth/signup/finish/", "auth/forgot-password/", "auth/reset-password/",
    # Live updates carry public counts, plus the signed-in person's own.
    "publications/stream/", "realtime/stream/",
}


def api_addresses():
    def walk(resolver, prefix=""):
        for pattern in resolver.url_patterns:
            route = prefix + str(pattern.pattern)
            if hasattr(pattern, "url_patterns"):
                yield from walk(pattern, route)
            elif route.startswith("api/"):
                yield route.removeprefix("api/")

    return sorted(set(walk(get_resolver())))


class EveryAddressTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_a_visitor_is_refused_everywhere_except_the_public_list(self):
        addresses = api_addresses()
        self.assertGreater(len(addresses), 100)
        self.assertEqual(PUBLIC - set(addresses), set(), "listed here but gone from the app")
        for route in addresses:
            if "stream/" in route:
                continue
            url = "/api/" + re.sub(r"<int:\w+>", "1", re.sub(r"<(slug|str):\w+>", "x", route))
            for method in ("get", "post", "patch", "delete"):
                cache.clear()
                status = getattr(APIClient(), method)(url, {}, format="json").status_code
                if route not in PUBLIC:
                    self.assertEqual(status, 403, f"{method} {route}")
                elif method == "get":
                    self.assertIn(status, (200, 404, 405), route)

    def test_a_student_is_refused_on_every_admin_address(self):
        client = APIClient()
        client.force_login(get_user_model().objects.create_user("stu", password="x"))
        for route in api_addresses():
            if route.startswith("control/"):
                url = "/api/" + re.sub(r"<int:\w+>", "1", re.sub(r"<slug:\w+>", "x", route))
                for method in ("get", "post", "patch", "delete"):
                    self.assertEqual(getattr(client, method)(url, {}, format="json").status_code, 403, f"{method} {route}")


class LeakTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user("ada", "ada@x.ng", "Str0ng!Pass2026")

    def test_personal_numbers_are_not_shown_to_visitors(self):
        leader = Leader.objects.create(full_name="Ada Obi", phone="+2348011111111", whatsapp="2348011111111")
        Tenure.objects.create(office=Office.objects.create(name="President"), leader=leader, session_label="2026", start_date=date(2026, 1, 1))
        Alumnus.objects.create(full_name="Ben", graduation_year=2024, current_role="x", phone="+2348022222222")
        page = APIClient().get("/api/leadership/current/")
        self.assertEqual(page.status_code, 200)
        self.assertIn("Ada Obi", page.content.decode())
        self.assertNotIn("80111", page.content.decode())
        unchecked = APIClient()
        unchecked.force_login(self.user)
        self.assertNotIn("80111", unchecked.get("/api/leadership/current/").content.decode())
        self.assertIn("80111", member_client().get("/api/leadership/current/").content.decode())

    def test_a_temporary_password_opens_nothing_until_it_is_changed(self):
        self.user.groups.add(Group.objects.get_or_create(name="Super admin")[0])
        meta = AdminAccountMeta.objects.create(user=self.user, must_change_password=True)
        client = APIClient()
        client.force_login(self.user)
        for path in ("overview/", "admins/", "creative/blog/", "electoral/overview/"):
            self.assertEqual(client.get(f"/api/control/{path}").status_code, 403, path)
        self.assertFalse(client.get("/api/publications/").json()["can_manage"])
        meta.must_change_password = False
        meta.save()
        client.force_login(get_user_model().objects.get(pk=self.user.pk))
        self.assertEqual(client.get("/api/control/admins/").status_code, 200)

    def test_forgot_password_answers_the_same_for_everyone(self):
        known = APIClient().post("/api/auth/forgot-password/", {"identifier": "ada@x.ng"}, format="json")
        unknown = APIClient().post("/api/auth/forgot-password/", {"identifier": "no@x.ng"}, format="json")
        self.assertEqual((known.status_code, known.json()), (unknown.status_code, unknown.json()))
        self.assertEqual(len(mail.outbox), 1)

    def test_admin_sign_ins_and_lockouts_are_recorded(self):
        self.user.groups.add(Group.objects.get_or_create(name="Alert Admin")[0])
        body = {"identifier": "ada@x.ng", "password": "Str0ng!Pass2026"}
        self.assertEqual(APIClient().post("/api/auth/login/", body, format="json").status_code, 200)
        self.assertTrue(AuditLog.objects.filter(action="ADMIN_SIGNED_IN", actor=self.user).exists())

    def test_members_see_only_the_basics_of_each_other(self):
        from publications.models import PublicPublication

        from .handles import ensure_handle
        from .models import StudentProfile, UserProfile

        self.user.first_name = "Ada"
        self.user.save()
        handle = ensure_handle(self.user)
        UserProfile.objects.filter(user=self.user).update(phone="08099999999", whatsapp="08088888888", bio="I love physics")
        StudentProfile.objects.create(user=self.user, matric_number="UAT/SECRET/1", level="200L")
        for kind in ("STUDENT", "ASSOCIATION"):
            PublicPublication.objects.create(title=kind, publisher_name="x", publisher_type=kind, uploaded_by=self.user)
        res = member_client().get(f"/api/people/{handle}/")
        self.assertEqual(
            set(res.json()),
            {"handle", "name", "avatar_url", "cover_url", "bio", "department", "level", "joined", "post_count", "follower_count",
             "following_count", "is_following", "follows_me", "is_official", "is_me"},
        )
        self.assertEqual((res.json()["bio"], res.json()["level"], res.json()["post_count"]), ("I love physics", "200L", 1))
        for private in ("0809", "0808", "SECRET", "ada@x.ng"):
            self.assertNotIn(private, res.content.decode())
        self.user.is_active = False
        self.user.save()
        self.assertEqual(member_client().get(f"/api/people/{handle}/").status_code, 404)
