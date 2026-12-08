from decimal import Decimal
import shutil

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import StudentProfile
from elections.models import CandidateApplication, Election, ElectoralPosition
from faculty.models import Announcement, Department


@override_settings(MEDIA_ROOT="test-elections-media")
class ElectionWorkflowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed")
        call_command("seed_elections")

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree("test-elections-media", ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient()
        User = get_user_model()
        self.student_user = User.objects.create_user(
            username="uat-csc-002",
            email="voter@bassa.uat.com",
            password="VoterPassword!2026",
            first_name="Ebi",
            last_name="Tari",
        )
        self.cs_dept = Department.objects.get(slug="computer-science")
        StudentProfile.objects.create(
            user=self.student_user,
            matric_number="UAT/CSC/2023/002",
            department=self.cs_dept,
            level="400L",
        )

    def test_matric_login_and_elections_hub(self):
        me = self.client.get("/api/auth/me/")
        csrf = me.cookies["csrftoken"].value
        self.client.credentials(HTTP_X_CSRFTOKEN=csrf)

        login_res = self.client.post(
            "/api/auth/login/",
            {"identifier": "uat/csc/2023/002", "password": "VoterPassword!2026"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertEqual(login_res.json()["student"]["matric_number"], "UAT/CSC/2023/002")

        hub = self.client.get("/api/elections/")
        self.assertEqual(hub.status_code, 200)
        types = {e["election_type"] for e in hub.json()["elections"]}
        self.assertEqual(types, {"FACULTY", "DEPARTMENTAL", "SENATE", "CLASS_REP"})
        self.assertTrue(Announcement.objects.filter(title__icontains="Election").exists())

    def test_candidate_application_screening_and_single_vote_tally(self):
        self.client.force_authenticate(user=self.student_user)
        president_pos = ElectoralPosition.objects.filter(
            election__election_type="FACULTY", title="President"
        ).first()
        self.assertIsNotNone(president_pos)

        doc = SimpleUploadedFile("clearance.pdf", b"%PDF-1.4\nclearance", content_type="application/pdf")
        testimonial = SimpleUploadedFile("testimonial.pdf", b"%PDF-1.4\ntest", content_type="application/pdf")
        receipt = SimpleUploadedFile("receipt.png", b"\x89PNG\r\n\x1a\n", content_type="image/png")

        res = self.client.post(
            "/api/elections/applications/",
            {
                "position": president_pos.id,
                "full_name": "Ebi Tari",
                "matric_number": "UAT/CSC/2023/002",
                "department": "computer-science",
                "student_class": "400L",
                "cgpa": "4.20",
                "office_status": "PAST",
                "prior_office_details": "300L Class Rep",
                "reasons_to_apply": "Serve students transparently.",
                "accepted_rules": "true",
                "payment_method": "BANK_TRANSFER",
                "payment_reference": "TRF-TEST-991",
                "supporting_document": doc,
                "testimonial": testimonial,
                "payment_receipt": receipt,
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, 201)
        app_id = res.json()["application"]["id"]

        # Candidate is pending until screened and paid
        app = CandidateApplication.objects.get(pk=app_id)
        self.assertEqual(app.screening_status, "PENDING")
        app.payment_status = "PAID"
        app.screening_status = "APPROVED"
        app.save()

        # Vote once succeeds, second vote for same position returns 409
        vote1 = self.client.post(
            f"/api/elections/positions/{president_pos.id}/vote/",
            {"candidate_id": app_id},
            format="json",
        )
        self.assertEqual(vote1.status_code, 201)
        self.assertEqual(vote1.json()["voted_candidate_id"], app_id)
        self.assertEqual(vote1.json()["total_votes"], 1)

        vote2 = self.client.post(
            f"/api/elections/positions/{president_pos.id}/vote/",
            {"candidate_id": app_id},
            format="json",
        )
        self.assertEqual(vote2.status_code, 409)
