from decimal import Decimal
import shutil

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import StudentProfile, StudentRecord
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
        StudentRecord.objects.create(
            matric_number="UAT/CSC/2023/002", full_name="Ebi Tari", email="voter@bassa.uat.com"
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

        # Private media gating: anonymous user and unrelated student are forbidden from reading candidate docs/receipts
        doc_url = app.supporting_document.url
        receipt_url = app.payment_receipt.url
        anon = APIClient()
        self.assertEqual(anon.get(doc_url).status_code, 403)
        self.assertEqual(anon.get(receipt_url).status_code, 403)

        other_student = get_user_model().objects.create_user("other-stu", "other@bassa.uat.com", "pw")
        other_client = APIClient()
        other_client.force_login(other_student)
        self.assertEqual(other_client.get(doc_url).status_code, 403)

        # Applicant owner and Electoral Admin CAN retrieve them
        self.client.force_login(self.student_user)
        owner_resp = self.client.get(doc_url)
        self.assertEqual(owner_resp.status_code, 200)
        owner_resp.close()

        from django.contrib.auth.models import Group
        from accounts.roles import ELECTORAL_ADMIN

        electoral_user = get_user_model().objects.create_user("el-chair", "chair@bassa.uat.com", "pw", is_staff=True)
        electoral_user.groups.add(Group.objects.get_or_create(name=ELECTORAL_ADMIN)[0])
        el_client = APIClient()
        el_client.force_login(electoral_user)
        el_doc = el_client.get(doc_url)
        self.assertEqual(el_doc.status_code, 200)
        el_doc.close()

    def test_spoofed_magic_bytes_rejected_on_nomination_upload(self):
        self.client.force_authenticate(user=self.student_user)
        president_pos = ElectoralPosition.objects.filter(
            election__election_type="FACULTY", title="President"
        ).first()
        fake_pdf = SimpleUploadedFile("fake.pdf", b"<html><script>evil()</script></html>", content_type="application/pdf")
        testimonial = SimpleUploadedFile("testimonial.pdf", b"%PDF-1.4\ntest", content_type="application/pdf")
        res = self.client.post(
            "/api/elections/applications/",
            {
                "position": president_pos.id,
                "full_name": "Ebi Tari",
                "matric_number": "UAT/CSC/2023/002",
                "student_class": "400L",
                "cgpa": "4.20",
                "reasons_to_apply": "Serve students transparently.",
                "accepted_rules": "true",
                "payment_method": "BANK_TRANSFER",
                "payment_reference": "TRF-SPOOF-001",
                "supporting_document": fake_pdf,
                "testimonial": testimonial,
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("do not match", res.json()["detail"])


@override_settings(MEDIA_ROOT="test-elections-media")
class VotingSafeguardTests(TestCase):
    """Who may vote, and when per-candidate counts are visible."""

    @classmethod
    def setUpTestData(cls):
        call_command("seed")
        call_command("seed_elections")

    def setUp(self):
        self.client = APIClient()
        User = get_user_model()
        self.cs_dept = Department.objects.get(slug="computer-science")
        self.student = User.objects.create_user(
            username="voter-1", password="VoterPassword!2026", first_name="Ada", last_name="Obi", email="ada@x.ng"
        )
        self.record = StudentRecord.objects.create(matric_number="UAT/CSC/2023/101", full_name="OBI, Ada Grace")
        StudentProfile.objects.create(
            user=self.student, matric_number="UAT/CSC/2023/101", department=self.cs_dept, level="300L"
        )
        self.president = ElectoralPosition.objects.get(election__election_type="FACULTY", title="President")
        self.candidate = CandidateApplication.objects.filter(
            position=self.president, screening_status="APPROVED", payment_status="PAID"
        ).first()
        self.assertIsNotNone(self.candidate)

    def _vote(self, position, candidate):
        return self.client.post(
            f"/api/elections/positions/{position.id}/vote/", {"candidate_id": candidate.id}, format="json"
        )

    def test_account_without_matric_profile_cannot_vote(self):
        admin = get_user_model().objects.create_user(username="admin-1", password="x", is_staff=True)
        self.client.force_authenticate(user=admin)
        res = self._vote(self.president, self.candidate)
        self.assertEqual(res.status_code, 403)
        self.assertFalse(self.candidate.votes_received.exists())

    def test_student_without_department_cannot_vote_in_departmental_race(self):
        position = ElectoralPosition.objects.filter(
            election__election_type="DEPARTMENTAL", department=self.cs_dept
        ).first()
        candidate = CandidateApplication.objects.filter(
            position=position, screening_status="APPROVED", payment_status="PAID"
        ).first()
        self.assertIsNotNone(candidate)
        no_dept = get_user_model().objects.create_user(
            username="voter-2", password="x", first_name="Tari", last_name="Bello"
        )
        StudentRecord.objects.create(matric_number="UAT/CSC/2023/102", full_name="Tari Bello")
        StudentProfile.objects.create(user=no_dept, matric_number="UAT/CSC/2023/102", department=None)
        self.client.force_authenticate(user=no_dept)
        self.assertEqual(self._vote(position, candidate).status_code, 403)

        # A student in that department still can.
        self.client.force_authenticate(user=self.student)
        self.assertEqual(self._vote(position, candidate).status_code, 201)

    def test_candidate_counts_hidden_until_results_published(self):
        election = self.president.election
        election.show_results = False
        election.save()
        self.client.force_authenticate(user=self.student)

        vote = self._vote(self.president, self.candidate)
        self.assertEqual(vote.status_code, 201)
        self.assertTrue(all(c["vote_count"] is None for c in vote.json()["candidates"]))

        detail = self.client.get(f"/api/elections/{election.slug}/").json()
        counts = [c["vote_count"] for p in detail["positions"] for c in p["candidates"]]
        self.assertTrue(counts)
        self.assertTrue(all(count is None for count in counts))

        election.show_results = True
        election.save()
        detail = self.client.get(f"/api/elections/{election.slug}/").json()
        president = next(p for p in detail["positions"] if p["id"] == self.president.id)
        voted = next(c for c in president["candidates"] if c["id"] == self.candidate.id)
        self.assertEqual(voted["vote_count"], 1)

    def test_unverified_student_cannot_vote_and_paystack_webhook_verifies_hmac(self):
        import hashlib
        import hmac
        import json
        from django.test import override_settings

        unverified = get_user_model().objects.create_user(username="unver", password="x")
        StudentProfile.objects.create(
            user=unverified,
            matric_number="UAT/CSC/2023/199",
            department=self.cs_dept,
            email_verified=False,
        )
        self.client.force_authenticate(user=unverified)
        res = self._vote(self.president, self.candidate)
        self.assertEqual(res.status_code, 403)

        app = CandidateApplication.objects.create(
            applicant=self.student,
            position=self.president,
            full_name="Test Nominee",
            matric_number="UAT/CSC/2023/101",
            student_class="300L",
            cgpa="4.00",
            reasons_to_apply="Serve.",
            payment_method="PAYSTACK",
            payment_reference="BASSA-HOOK-001",
            amount_naira=self.president.form_fee_naira,
            payment_status="PENDING",
        )
        payload = json.dumps(
            {
                "event": "charge.success",
                "data": {
                    "reference": "BASSA-HOOK-001",
                    "status": "success",
                    "amount": int(self.president.form_fee_naira * 100),
                },
            }
        ).encode("utf-8")

        self.client.force_authenticate(user=None)
        with override_settings(PAYSTACK_SECRET_KEY="sk_test_secret_123"):
            bad = self.client.post(
                "/api/elections/paystack/webhook/",
                data=payload,
                content_type="application/json",
                HTTP_X_PAYSTACK_SIGNATURE="invalid",
            )
            self.assertEqual(bad.status_code, 403)

            sig = hmac.new(b"sk_test_secret_123", payload, hashlib.sha512).hexdigest()
            good = self.client.post(
                "/api/elections/paystack/webhook/",
                data=payload,
                content_type="application/json",
                HTTP_X_PAYSTACK_SIGNATURE=sig,
            )
            self.assertEqual(good.status_code, 200)
        app.refresh_from_db()
        self.assertEqual(app.payment_status, "PAID")

    def _expect_vote(self, expected, position=None, candidate=None):
        self.client.force_authenticate(user=get_user_model().objects.get(pk=self.student.pk))
        res = self._vote(position or self.president, candidate or self.candidate)
        self.assertEqual(res.status_code, expected, res.content)

    def test_only_listed_students_can_vote(self):
        self.record.delete()
        self._expect_vote(403)  # no list at all
        StudentRecord.objects.create(matric_number="UAT/CSC/2023/555", full_name="Ada Obi")
        self._expect_vote(403)  # listed under another number
        entry = StudentRecord.objects.create(matric_number="UAT/CSC/2023/101", full_name="Someone Else")
        self._expect_vote(403)  # wrong name
        entry.full_name, entry.email = "Ada Obi", "other@x.ng"
        entry.save()
        self._expect_vote(403)  # the listed email wins over a matching name
        entry.email = "ADA@x.ng"
        entry.save()
        self._expect_vote(201)

    def test_listed_department_beats_the_editable_profile_department(self):
        self.record.department = Department.objects.get(slug="physics")
        self.record.save()
        position = ElectoralPosition.objects.filter(
            election__election_type="DEPARTMENTAL", department=self.cs_dept
        ).first()
        self._expect_vote(403, position, position.applications.first())

    def _application(self, method, reference):
        return CandidateApplication.objects.create(
            applicant=self.student, position=self.president, full_name="N", matric_number="UAT/CSC/2023/101",
            student_class="300L", cgpa="4.00", reasons_to_apply="Serve.", payment_method=method,
            payment_reference=reference, amount_naira=5000,
        )

    def _verify(self, app, **data):
        from unittest import mock

        body = {"status": "success", "amount": 500000, "currency": "NGN", "reference": app.payment_reference, **data}
        self.client.force_authenticate(user=self.student)
        with mock.patch("elections.views._paystack_request", return_value=(True, {"data": body})) as call:
            res = self.client.post(
                "/api/elections/paystack/verify/", {"reference": app.payment_reference}, format="json"
            )
        app.refresh_from_db()
        return res.status_code, app.payment_status, call

    def test_a_paid_reference_cannot_be_reused(self):
        transfer = self._application("BANK_TRANSFER", "BASSA-EL-PAID?x=1")
        code, paid, call = self._verify(transfer, reference="BASSA-EL-PAID")
        self.assertEqual((code, paid), (404, "PENDING"))
        call.assert_not_called()

        odd = self._application("PAYSTACK", "BASSA-EL-PAID?x=2")
        code, paid, call = self._verify(odd, reference="BASSA-EL-PAID")
        self.assertEqual((code, paid), (400, "PENDING"))
        self.assertTrue(call.call_args.args[1].endswith("BASSA-EL-PAID%3Fx%3D2"))

    def test_paystack_needs_full_amount_in_naira(self):
        app = self._application("PAYSTACK", "BASSA-EL-OK")
        self.assertEqual(self._verify(app, amount=499999)[:2], (400, "PENDING"))
        self.assertEqual(self._verify(app, currency="GHS")[:2], (400, "PENDING"))
        self.assertEqual(self._verify(app)[:2], (200, "PAID"))

    def test_bank_transfer_is_off_until_an_account_is_published(self):
        from elections.models import ElectionConfig

        ElectionConfig.objects.all().delete()
        self.assertEqual(ElectionConfig.get_solo().faculty_account_number, "")
        pdf = lambda name: SimpleUploadedFile(name, b"%PDF-1.4", content_type="application/pdf")
        self.client.force_authenticate(user=self.student)
        res = self.client.post(
            "/api/elections/applications/",
            {
                "position": self.president.id, "full_name": "Ada Obi", "student_class": "300L", "cgpa": "4.2",
                "reasons_to_apply": "Serve.", "accepted_rules": "true", "payment_reference": "TRF-1",
                "supporting_document": pdf("a.pdf"), "testimonial": pdf("b.pdf"),
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("not been published", res.json()["detail"])
