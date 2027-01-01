import re
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

PASSWORD = "Correct-Horse-42"


class LoginTests(TestCase):
    def setUp(self):
        cache.clear()  # reset the login throttle between tests
        self.user = get_user_model().objects.create_user("ada", "Ada@Example.com", PASSWORD, first_name="Ada")
        self.user.groups.add(Group.objects.create(name="Moderator"))
        self.client = APIClient()

    def post_login(self, email, password, client=None):
        return (client or self.client).post("/api/auth/login/", {"email": email, "password": password}, format="json")

    def test_me_is_anonymous_and_sets_csrf_cookie(self):
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.json(), {"authenticated": False})
        self.assertIn("csrftoken", response.cookies)

    def test_login_with_email_any_case(self):
        response = self.post_login("ada@example.com", PASSWORD)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["roles"], ["Moderator"])
        self.assertTrue(self.client.get("/api/auth/me/").json()["authenticated"])

    def test_wrong_password_and_unknown_email_give_same_error(self):
        wrong = self.post_login("ada@example.com", "nope")
        unknown = self.post_login("nobody@example.com", "nope")
        self.assertEqual(wrong.status_code, 400)
        self.assertEqual(wrong.json(), unknown.json())

    def test_inactive_user_cannot_log_in(self):
        self.user.is_active = False
        self.user.save()
        self.assertEqual(self.post_login("ada@example.com", PASSWORD).status_code, 400)

    def test_login_requires_csrf_token(self):
        strict = APIClient(enforce_csrf_checks=True)
        self.assertEqual(self.post_login("ada@example.com", PASSWORD, strict).status_code, 403)
        token = strict.get("/api/auth/me/").cookies["csrftoken"].value
        strict.credentials(HTTP_X_CSRFTOKEN=token)
        self.assertEqual(self.post_login("ada@example.com", PASSWORD, strict).status_code, 200)

    def test_sixth_attempt_in_a_minute_is_throttled(self):
        for _ in range(5):
            self.assertEqual(self.post_login("ada@example.com", "nope").status_code, 400)
        self.assertEqual(self.post_login("ada@example.com", PASSWORD).status_code, 429)

    def test_passwords_are_hashed_with_argon2(self):
        self.assertTrue(self.user.password.startswith("argon2"))

    def test_logout(self):
        self.post_login("ada@example.com", PASSWORD)
        self.assertEqual(self.client.post("/api/auth/logout/").status_code, 204)
        self.assertFalse(self.client.get("/api/auth/me/").json()["authenticated"])

    def test_profile_update_summary_and_password_change(self):
        self.post_login("ada@example.com", PASSWORD)
        summary = self.client.get("/api/auth/profile/")
        self.assertEqual(summary.status_code, 200)
        self.assertIn("summary", summary.json())

        updated = self.client.patch(
            "/api/auth/profile/",
            {"full_name": "Ada Lovelace", "bio": "300L CS student", "phone": "+2348011112222"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["name"], "Ada Lovelace")
        self.assertEqual(updated.json()["bio"], "300L CS student")

        bad_pw = self.client.post(
            "/api/auth/change-password/",
            {"current_password": "wrong", "new_password": "NewStrong!Pass2026"},
            format="json",
        )
        self.assertEqual(bad_pw.status_code, 400)

        good_pw = self.client.post(
            "/api/auth/change-password/",
            {"current_password": PASSWORD, "new_password": "NewStrong!Pass2026"},
            format="json",
        )
        self.assertEqual(good_pw.status_code, 200)

    def test_profile_cover_image_upload_and_reset(self):
        from io import BytesIO
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile

        self.post_login("ada@example.com", PASSWORD)
        buf = BytesIO()
        Image.new("RGB", (40, 20), color=(30, 120, 90)).save(buf, format="PNG")
        cover = SimpleUploadedFile("cover.png", buf.getvalue(), content_type="image/png")

        res = self.client.patch("/api/auth/profile/", {"cover_image": cover}, format="multipart")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json().get("cover_url"))

        reset = self.client.patch("/api/auth/profile/", {"remove_cover": "true"}, format="multipart")
        self.assertEqual(reset.status_code, 200)
        self.assertIsNone(reset.json().get("cover_url"))

    def test_a_forgotten_password_is_reset_with_the_matric_number(self):
        from django.core import mail

        from .models import StudentProfile

        StudentProfile.objects.create(user=self.user, matric_number="UAT26/03/04/0099")
        who = {"identifier": "UAT26/03/04/0099"}
        self.assertEqual(self.client.post("/api/auth/forgot-password/", who, format="json").status_code, 200)
        code = re.search(r"(?m)^(\d{6})$", mail.outbox[-1].body).group(1)
        new = "BrandNew!Password2026"
        res = self.client.post("/api/auth/reset-password/", {**who, "code": code, "new_password": new}, format="json")
        self.assertEqual(res.status_code, 200)
        for password, status in ((PASSWORD, 400), (new, 200)):
            res = self.client.post("/api/auth/login/", {**who, "password": password}, format="json")
            self.assertEqual(res.status_code, status)


class AccountLimitTests(TestCase):
    """Limits must hold when the client fakes a new IP address on every request."""

    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user("ada", "ada@example.com", PASSWORD)
        self.client = APIClient()
        self.calls = 0

    def post(self, path, data):
        self.calls += 1
        return self.client.post(
            f"/api/auth/{path}/", data, format="json", HTTP_X_FORWARDED_FOR=f"10.0.{self.calls // 250}.{self.calls % 250}"
        )

    def login(self, identifier, password):
        return self.post("login", {"identifier": identifier, "password": password}).status_code

    def test_login_locks_per_account_and_not_for_others(self):
        get_user_model().objects.create_user("ben", "ben@example.com", PASSWORD)
        # Email and username count towards the same account.
        self.assertEqual([self.login(("ada", "ada@example.com")[i % 2], "no") for i in range(10)], [400] * 10)
        self.assertEqual(self.login("ada", PASSWORD), 429)
        self.assertEqual(self.login("ben", PASSWORD), 200)

    def test_unknown_account_locks_the_same_way(self):
        self.assertEqual([self.login("ghost", "no") for _ in range(11)], [400] * 10 + [429])

    def test_success_clears_the_count(self):
        for _ in range(3):
            for _ in range(9):
                self.login("ada", "no")
            self.assertEqual(self.login("ada", PASSWORD), 200)

    def test_reset_codes_are_limited_per_account(self):
        from django.core import mail

        for _ in range(12):
            self.assertEqual(self.post("forgot-password", {"identifier": "ada"}).status_code, 200)
        self.assertEqual(len(mail.outbox), 5)

    def test_code_dies_after_five_wrong_guesses(self):
        import re

        from django.core import mail

        self.post("forgot-password", {"identifier": "ada"})
        code = re.search(r"(?m)^(\d{6})$", mail.outbox[0].body).group(1)
        wrong = "111111" if code != "111111" else "222222"
        data = {"identifier": "ada", "new_password": "BrandNew!Password2026"}
        for _ in range(5):
            self.assertEqual(self.post("reset-password", {**data, "code": wrong}).status_code, 400)
        self.assertEqual(self.post("reset-password", {**data, "code": code}).status_code, 400)
