from datetime import date, datetime, timedelta
from decimal import Decimal
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import StudentProfile
from elections.models import CandidateApplication, Election, ElectoralPosition
from faculty.models import Semester
from publications.models import PublicPublication
from scams.services import submit_safety_report
from showcase.models import StudentProject

from .reports import run

PASSWORD = "Str0ng!Pass2026"


class SendingTests(TestCase):
    def setUp(self):
        cache.clear()
        self.boss = self.admin("boss", "Super admin")
        self.student = get_user_model().objects.create_user("stu", "stu@x.ng", PASSWORD, first_name="Ada", last_name="Obi")
        StudentProfile.objects.create(user=self.student, matric_number="UAT/1")

    def admin(self, name, group):
        user = get_user_model().objects.create_user(name, f"{name}@x.ng", PASSWORD, first_name=name.title())
        user.groups.add(Group.objects.get_or_create(name=group)[0])
        return user

    def as_user(self, user):
        client = APIClient()
        client.force_login(user)
        return client

    def login(self, client, name, password=PASSWORD):
        cache.delete_pattern("throttle*") if hasattr(cache, "delete_pattern") else None
        with mock.patch("accounts.views.LoginRateThrottle.allow_request", return_value=True):
            return client.post("/api/auth/login/", {"identifier": name, "password": password}, format="json")

    def sent(self):
        out = [(m.to[0], m.subject) for m in mail.outbox]
        mail.outbox.clear()
        return out

    def test_password_change_and_suspension(self):
        self.as_user(self.student).post(
            "/api/auth/change-password/", {"current_password": PASSWORD, "new_password": "An0ther!Pass26"}, format="json"
        )
        self.assertEqual(self.sent(), [("stu@x.ng", "Your BASSA password was changed")])
        url = f"/api/control/students/{self.student.pk}/"
        self.as_user(self.boss).patch(url, {"is_active": False, "reason": "Fake payment links"}, format="json")
        self.assertIn("Fake payment links", mail.outbox[0].body)
        self.assertEqual(self.sent(), [("stu@x.ng", "About your BASSA account")])

    def test_lockout_alerts_once_and_attacks_cannot_flood_the_inbox(self):
        for _ in range(14):
            self.login(APIClient(), "stu@x.ng", "wrong")
        self.assertEqual(self.sent(), [("boss@x.ng", "Security alert: Many failed logins")])
        from .alerts import too_many_failed_logins

        for _ in range(30):
            too_many_failed_logins(self.student)
        self.assertEqual(len(self.sent()), 9)

    def test_only_a_new_admin_device_alerts(self):
        laptop, phone = APIClient(), APIClient()
        self.login(laptop, "boss")
        self.login(laptop, "boss")
        self.assertEqual(self.sent(), [])
        self.login(phone, "boss")
        self.assertEqual(self.sent(), [("boss@x.ng", "Security alert: An admin signed in on a new device")])
        self.login(phone, "boss")
        self.login(APIClient(), "stu@x.ng")
        self.assertEqual(self.sent(), [])

    def test_new_admin_alerts_the_super_admin(self):
        self.as_user(self.boss).post(
            "/api/control/admins/", {"branch": "ALERT_ADMIN", "full_name": "New One", "email": "new@x.ng"}, format="json"
        )
        self.assertEqual(
            self.sent(), [("boss@x.ng", "Security alert: A new admin was created"), ("new@x.ng", "Your BASSA Alert Admin login")]
        )

    def test_many_deletions_alert_once(self):
        creative = self.as_user(self.admin("creative", "Creative Admin"))
        for n in range(12):
            post = PublicPublication.objects.create(title=f"P{n}", publisher_name="A", uploaded_by=self.student)
            creative.delete(f"/api/publications/posts/{post.slug}/")
        self.assertEqual(self.sent(), [("boss@x.ng", "Security alert: Many posts deleted quickly")])

    def test_urgent_report_names_only_the_code(self):
        self.admin("alert", "Alert Admin")
        common = dict(
            category="OTHER_SAFETY", accused_role="PREFER_NOT_TO_SAY", location_or_department="", description="SECRET",
            is_anonymous=True, contact_name="", contact_email="", contact_phone="", user=None,
        )
        submit_safety_report(urgency="STANDARD", **common)
        self.assertEqual(mail.outbox, [])
        report = submit_safety_report(urgency="URGENT", **common)
        self.assertEqual({m.to[0] for m in mail.outbox}, {"alert@x.ng", "boss@x.ng"})
        self.assertIn(report.tracking_id, mail.outbox[0].body)
        self.assertNotIn("SECRET", mail.outbox[0].message().as_string())

    def candidate(self):
        office = ElectoralPosition.objects.create(election=Election.objects.create(title="2027 General", description="x"), title="PRO")
        return CandidateApplication.objects.create(
            position=office, applicant=self.student, full_name="Ada Obi", matric_number="UAT/1", student_class="300L",
            cgpa=Decimal("4.0"), reasons_to_apply="x",
        )

    def test_candidate_hears_each_decision_once(self):
        client, url = self.as_user(self.boss), f"/api/control/electoral/applications/{self.candidate().pk}/"
        for body in ({"payment_status": "PAID"}, {"payment_status": "PAID"}, {"screening_status": "APPROVED"}, {"screening_notes": "ok"}):
            client.patch(url, body, format="json")
        self.assertEqual(
            self.sent(), [("stu@x.ng", "Your candidacy: Payment confirmed"), ("stu@x.ng", "Your candidacy: Approved")]
        )

    def test_the_daily_job_sends_what_is_due_once(self):
        self.admin("creative", "Creative Admin")
        self.admin("electoral", "Electoral Admin")
        self.candidate()
        StudentProject.objects.create(title="Lab Timer", description="x", builder_name="Tari")
        Semester.objects.create(name="First Semester", start_date=date(2026, 9, 1), end_date=date(2027, 1, 3))
        monday = date(2027, 1, 4)
        self.assertEqual(run(monday), ["approvals", "candidates", "weekly report", "semester report"])
        subjects = [s for to, s in self.sent() if to == "boss@x.ng"]
        self.assertIn("Your week on BASSA, 28 December 2026 to 3 January 2027", subjects)
        self.assertEqual(run(monday), [])
        self.assertEqual(run(monday + timedelta(days=1)), ["approvals", "candidates"])

    def test_report_counts_only_its_own_days(self):
        zone = timezone.get_current_timezone()
        for day in (datetime(2026, 12, 27, 23, 59), datetime(2026, 12, 28, 0, 0), datetime(2027, 1, 3, 23, 59), datetime(2027, 1, 4, 0, 0)):
            PublicPublication.objects.create(title="P", publisher_name="A", published_at=day.replace(tzinfo=zone))
        run(date(2027, 1, 6))
        self.assertRegex(mail.outbox[0].body, r"2\n+Posts")

    def test_a_failed_email_is_tried_again_and_stops_nothing(self):
        with mock.patch("mailer.service.get_connection", side_effect=OSError("down")):
            self.assertEqual(run(date(2027, 1, 4)), [])
            res = self.as_user(self.student).post(
                "/api/auth/change-password/", {"current_password": PASSWORD, "new_password": "An0ther!Pass26"}, format="json"
            )
            self.assertEqual(res.status_code, 200)
        self.assertEqual(run(date(2027, 1, 4)), ["weekly report"])
