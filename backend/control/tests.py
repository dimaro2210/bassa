from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import AdminAccountMeta
from accounts.roles import ALERT_ADMIN, CREATIVE_ADMIN, ELECTORAL_ADMIN
from blog.models import BlogCategory, BlogPost
from elections.models import CandidateApplication, Election, ElectoralPosition
from scams.models import SafetyReport, SafetyStatus


class ControlCenterRBACTests(TestCase):
    def setUp(self):
        cache.clear()
        User = get_user_model()
        self.super_admin = User.objects.create_superuser("super", "super@bassa.uat.com", "SuperPass!2026")
        self.creative = User.objects.create_user("creative", "creative@bassa.uat.com", "Creative!2026")
        self.creative.groups.add(Group.objects.get_or_create(name=CREATIVE_ADMIN)[0])

        self.alert = User.objects.create_user("alert", "alert@bassa.uat.com", "Alert!2026")
        self.alert.groups.add(Group.objects.get_or_create(name=ALERT_ADMIN)[0])

        self.electoral = User.objects.create_user("electoral", "electoral@bassa.uat.com", "Electoral!2026")
        self.electoral.groups.add(Group.objects.get_or_create(name=ELECTORAL_ADMIN)[0])

        self.student = User.objects.create_user("stu", "stu@student.uat.edu.ng", "Student!2026")
        self.client = APIClient()

    def test_students_cannot_access_control_center(self):
        self.client.force_login(self.student)
        self.assertEqual(self.client.get("/api/control/overview/").status_code, 403)
        self.assertEqual(self.client.get("/api/control/admins/").status_code, 403)

    def test_branch_isolation_across_creative_alert_and_electoral(self):
        # Creative Admin: allowed creative, blocked from alert, electoral, and superadmin endpoints
        self.client.force_login(self.creative)
        self.assertEqual(self.client.get("/api/control/creative/blog/").status_code, 200)
        self.assertEqual(self.client.get("/api/control/alert/safety-reports/").status_code, 403)
        self.assertEqual(self.client.get("/api/control/electoral/overview/").status_code, 403)
        self.assertEqual(self.client.get("/api/control/admins/").status_code, 403)

        # Alert Admin: allowed alert, blocked from creative, electoral, and superadmin
        self.client.force_login(self.alert)
        self.assertEqual(self.client.get("/api/control/alert/safety-reports/").status_code, 200)
        self.assertEqual(self.client.get("/api/control/creative/blog/").status_code, 403)
        self.assertEqual(self.client.get("/api/control/electoral/overview/").status_code, 403)
        self.assertEqual(self.client.get("/api/control/admins/").status_code, 403)

        # Electoral Admin: allowed electoral, blocked from creative, alert, and superadmin
        self.client.force_login(self.electoral)
        self.assertEqual(self.client.get("/api/control/electoral/overview/").status_code, 200)
        self.assertEqual(self.client.get("/api/control/alert/safety-reports/").status_code, 403)
        self.assertEqual(self.client.get("/api/control/creative/blog/").status_code, 403)

        # Software Admin oversees everything
        self.client.force_login(self.super_admin)
        self.assertEqual(self.client.get("/api/control/admins/").status_code, 200)
        self.assertEqual(self.client.get("/api/control/creative/blog/").status_code, 200)
        self.assertEqual(self.client.get("/api/control/alert/safety-reports/").status_code, 200)
        self.assertEqual(self.client.get("/api/control/electoral/overview/").status_code, 200)
        self.assertEqual(self.client.get("/api/control/software/audit/").status_code, 200)

    def test_software_admin_creates_admin_with_temp_login_and_can_modify_later(self):
        self.client.force_login(self.super_admin)
        create_res = self.client.post(
            "/api/control/admins/",
            {
                "email": "new.alert@bassa.uat.com",
                "full_name": "Kemi Welfare",
                "branch": "ALERT_ADMIN",
                "branch_title": "Welfare & Ethics Lead",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        payload = create_res.json()
        temp_pw = payload["temporary_password"]
        self.assertTrue(payload["must_change_password"])
        self.assertEqual(len(mail.outbox), 2)  # the login, and an alert to the Super admin
        self.assertIn(temp_pw, self._login_email().body)
        self.assertIn("http://localhost:5173/admin", self._login_email().body)

        # New admin logs in with email + temporary password
        admin_client = APIClient()
        login_res = admin_client.post(
            "/api/auth/login/",
            {"identifier": "new.alert@bassa.uat.com", "password": temp_pw},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertTrue(login_res.json()["must_change_password"])
        self.assertEqual(login_res.json()["admin_branches"], ["alert"])

        # New admin sets their own permanent password and username
        setup_res = admin_client.post(
            "/api/auth/complete-setup/",
            {
                "username": "kemi-welfare",
                "full_name": "Kemi Welfare-Ojo",
                "new_password": "MyPermanent!Pass2026",
            },
            format="json",
        )
        self.assertEqual(setup_res.status_code, 200)
        self.assertFalse(setup_res.json()["must_change_password"])
        self.assertEqual(setup_res.json()["username"], "kemi-welfare")

        # Software admin changes their branch to CREATIVE_ADMIN and suspends them, affecting them immediately
        target_id = payload["id"]
        patch_res = self.client.patch(
            f"/api/control/admins/{target_id}/",
            {"branch": "CREATIVE_ADMIN", "is_active": False},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["branch"], "CREATIVE_ADMIN")
        self.assertEqual(patch_res.json()["branches"], [])
        self.assertFalse(patch_res.json()["is_active"])

        # Suspended admin can no longer access Control Center
        self.assertEqual(admin_client.get("/api/control/creative/blog/").status_code, 403)

    def test_creative_alert_and_electoral_mutations(self):
        # Creative posts a blog post directly
        self.client.force_login(self.creative)
        BlogCategory.objects.create(name="News")
        blog_res = self.client.post(
            "/api/control/creative/blog/",
            {"title": "Science Week Updates", "excerpt": "Schedule out.", "body": "Details here.", "publish": True},
            format="json",
        )
        self.assertEqual(blog_res.status_code, 201)
        self.assertEqual(BlogPost.objects.filter(status="PUBLISHED").count(), 1)

        # Alert admin updates safety report
        report = SafetyReport.objects.create(
            tracking_id="ALERT-TEST-1234",
            category="CYBER_BULLYING",
            description="Online harassment in class group.",
            is_anonymous=True,
        )
        self.client.force_login(self.alert)
        alert_res = self.client.patch(
            f"/api/control/alert/safety-reports/{report.pk}/",
            {"status": SafetyStatus.ACTION_TAKEN, "public_response": "Warned perpetrator and escalated."},
            format="json",
        )
        self.assertEqual(alert_res.status_code, 200)

        # Electoral admin screens candidate
        election = Election.objects.create(title="2026 General", description="Faculty elections")
        pos = ElectoralPosition.objects.create(election=election, title="President")
        cand = CandidateApplication.objects.create(
            position=pos,
            full_name="Test Candidate",
            matric_number="UAT26/01/01/0001",
            student_class="400L",
            cgpa="4.10",
            reasons_to_apply="Serve students.",
        )
        self.client.force_login(self.electoral)
        el_res = self.client.patch(
            f"/api/control/electoral/applications/{cand.pk}/",
            {"payment_status": "PAID", "screening_status": "APPROVED"},
            format="json",
        )
        self.assertEqual(el_res.status_code, 200)
        cand.refresh_from_db()
        self.assertTrue(cand.is_eligible_for_ballot)

    def test_production_smtp_mode_hides_temp_password_from_api_response(self):
        from django.test import override_settings

        self.client.force_login(self.super_admin)
        with override_settings(DEBUG=False, EMAIL_HOST="smtp.zoho.com", EMAIL_HOST_PASSWORD="x"):
            res = self.client.post(
                "/api/control/admins/",
                {
                    "email": "prod.admin@bassa.uat.com",
                    "full_name": "Prod Admin",
                    "branch": "CREATIVE_ADMIN",
                },
                format="json",
            )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertTrue(data["email_sent"])
        self.assertNotIn("temporary_password", data)
        self.assertEqual(len(mail.outbox), 2)  # the login, and an alert to the Super admin
        self.assertIn("Temporary password", self._login_email().body)

    def _login_email(self):
        return next(m for m in mail.outbox if m.subject.endswith(" login"))

    def _upload(self, text, mode="add"):
        from django.core.files.uploadedfile import SimpleUploadedFile

        raw = text if isinstance(text, bytes) else text.encode("utf-8")
        return self.client.post(
            "/api/control/electoral/student-list/",
            {"file": SimpleUploadedFile("students.csv", raw, content_type="text/csv"), "mode": mode},
            format="multipart",
        )

    def test_student_list_upload(self):
        from accounts.models import StudentRecord
        from audit.models import AuditLog
        from faculty.models import Department

        Department.objects.create(name="Physics", short_description="p", overview="p")
        self.client.force_login(self.electoral)
        res = self._upload("\ufeffMatric No,Name,Email,Department\nuat/1/001,Ada Obi,ADA@x.ng,physics\n\nUAT/1/002,Tari Bello,,\n")
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual((res.json()["total"], res.json()["without_email"]), (2, 1))
        ada = StudentRecord.objects.get(matric_number="UAT/1/001")
        self.assertEqual((ada.email, ada.department.name), ("ada@x.ng", "Physics"))
        self.assertNotIn("Ada", str(AuditLog.objects.get(action="STUDENT_LIST_UPLOADED").after))

        # Adding updates a known student and keeps the rest; Excel often uses semicolons and cp1252.
        self.assertEqual(self._upload("matric;full name\nUAT/1/002;Zoë Bello\nUAT/1/003;New One\n".encode("cp1252")).status_code, 200)
        self.assertEqual(StudentRecord.objects.count(), 3)
        self.assertEqual(StudentRecord.objects.get(matric_number="UAT/1/002").full_name, "Zoë Bello")

        # One bad row saves nothing, even when replacing.
        bad = self._upload("matric,name,email\nUAT/1/009,Ok Name,\nUAT/1/009,Twice,nope\n", "replace")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(len(bad.json()["errors"]), 2)
        self.assertEqual(self._upload("name\nAda\n").status_code, 400)
        self.assertEqual(self._upload("").status_code, 400)
        self.assertEqual(StudentRecord.objects.count(), 3)

        self.assertEqual(self._upload("matric,name\nUAT/1/009,Only One\n", "replace").json()["total"], 1)

    def test_student_list_is_for_electoral_admins_only(self):
        for user in (self.student, self.creative, self.alert):
            self.client.force_login(user)
            self.assertEqual(self.client.get("/api/control/electoral/student-list/").status_code, 403)
            self.assertEqual(self._upload("matric,name\nUAT/1/009,Only One\n").status_code, 403)

    def test_software_admin_edits_about_text_and_contacts(self):
        url = "/api/control/software/site/"
        self.client.force_login(self.electoral)
        self.assertEqual(self.client.get(url).status_code, 403)
        self.client.force_login(self.super_admin)
        bad = self.client.patch(url, {"tiktok_url": "javascript:alert(1)"}, format="json")
        self.assertEqual(bad.status_code, 400)
        ok = self.client.patch(url, {"dean_name": "Prof. Real", "email": "hi@bassa.ng", "tiktok_url": ""}, format="json")
        self.assertEqual(ok.status_code, 200, ok.content)
        public = APIClient()
        self.assertEqual(public.get("/api/faculty/").json()["profile"]["dean_name"], "Prof. Real")
        contact = public.get("/api/contact/").json()
        self.assertEqual((contact["email"], contact["tiktok_url"]), ("hi@bassa.ng", ""))

    def test_each_branch_admin_can_log_in_and_sees_only_their_branch(self):
        for user, password, branch in (
            ("creative", "Creative!2026", "creative"),
            ("alert@bassa.uat.com", "Alert!2026", "alert"),
            ("electoral", "Electoral!2026", "electoral"),
        ):
            cache.clear()
            client = APIClient()
            res = client.post("/api/auth/login/", {"identifier": user, "password": password}, format="json")
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["admin_branches"], [branch])
            self.assertTrue(res.json()["can_open_control"])
            self.assertEqual(client.get("/api/control/overview/").json()["branches"], [branch])
