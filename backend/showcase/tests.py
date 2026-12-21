from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from faculty.models import Department

from .models import CreativeCraft, CreativeProfile, StudentProject, SubmissionStatus

User = get_user_model()


class ShowcaseApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.dept = Department.objects.create(
            name="Computer Science",
            short_description="Computing",
            overview="CS dept",
        )
        self.student = User.objects.create_user(
            username="student1",
            email="student1@student.uat.edu.ng",
            password="DemoStudent!2026",
            first_name="Ada",
            last_name="Okafor",
        )
        self.approved_app = StudentProject.objects.create(
            title="Live App",
            tagline="Approved app",
            description="Full description",
            builder_name="Ada Okafor",
            department=self.dept,
            live_url="https://example.com/app",
            status=SubmissionStatus.APPROVED,
        )
        self.pending_app = StudentProject.objects.create(
            title="Unapproved App",
            tagline="Pending",
            description="Should stay hidden",
            builder_name="Someone",
            live_url="https://example.com/pending",
            status=SubmissionStatus.PENDING,
        )
        self.approved_creative = CreativeProfile.objects.create(
            full_name="Tobi Visuals",
            craft=CreativeCraft.PHOTOGRAPHY,
            department=self.dept,
            tiktok_handle="@tobivisuals",
            status=SubmissionStatus.APPROVED,
        )

    def test_requires_authentication(self):
        self.assertIn(self.client.get("/api/showcase/").status_code, (401, 403))
        self.assertIn(self.client.post("/api/showcase/projects/submit/", {}, format="json").status_code, (401, 403))

    def test_authenticated_student_views_approved_only(self):
        self.client.force_login(self.student)
        res = self.client.get("/api/showcase/")
        self.assertEqual(res.status_code, 200)
        titles = [p["title"] for p in res.json()["projects"]]
        self.assertEqual(titles, ["Live App"])
        self.assertEqual([c["full_name"] for c in res.json()["creatives"]], ["Tobi Visuals"])

    def test_recommend_toggle(self):
        self.client.force_login(self.student)
        res1 = self.client.post(f"/api/showcase/projects/{self.approved_app.id}/recommend/")
        self.assertEqual(res1.status_code, 200)
        self.assertTrue(res1.json()["recommended"])
        self.assertEqual(res1.json()["recommend_count"], 1)

        res2 = self.client.post(f"/api/showcase/projects/{self.approved_app.id}/recommend/")
        self.assertEqual(res2.status_code, 200)
        self.assertFalse(res2.json()["recommended"])
        self.assertEqual(res2.json()["recommend_count"], 0)

    def test_submit_project_and_creative_default_pending(self):
        self.client.force_login(self.student)
        p_res = self.client.post(
            "/api/showcase/projects/submit/",
            {
                "title": "New Utility",
                "tagline": "Helps freshers",
                "description": "Utility tool for FBAS students",
                "builder_name": "Ada Okafor",
                "department_slug": self.dept.slug,
                "live_url": "https://example.com/new-utility",
            },
            format="json",
        )
        self.assertEqual(p_res.status_code, 201)
        self.assertEqual(p_res.json()["project"]["status"], SubmissionStatus.PENDING)

        c_res = self.client.post(
            "/api/showcase/creatives/submit/",
            {
                "full_name": "Ada Designs",
                "craft": CreativeCraft.GRAPHIC_DESIGN,
                "department_slug": self.dept.slug,
                "tiktok_handle": "@adadesigns",
            },
            format="json",
        )
        self.assertEqual(c_res.status_code, 201)
        self.assertEqual(c_res.json()["creative"]["status"], SubmissionStatus.PENDING)

        # Still hidden from public hub until Admin approves
        hub = self.client.get("/api/showcase/").json()
        self.assertEqual(len(hub["projects"]), 1)
        self.assertEqual(len(hub["creatives"]), 1)

        mine = self.client.get("/api/showcase/my-submissions/").json()
        self.assertEqual(len(mine["projects"]), 1)
        self.assertEqual(len(mine["creatives"]), 1)


class ShowcaseUploadSafetyTests(TestCase):
    """Uploads are served from the site's own origin, so pages and scripts must never run."""

    def setUp(self):
        self.client = APIClient()
        self.student = User.objects.create_user(username="uploader", password="x")
        self.client.force_login(self.student)

    def _submit(self, upload):
        return self.client.post(
            "/api/showcase/projects/submit/",
            {
                "title": "Packaged App",
                "description": "An app with a download",
                "builder_name": "Ada Okafor",
                "download_file": upload,
            },
            format="multipart",
        )

    def test_html_and_svg_packages_are_refused(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        for name, ctype in [("evil.html", "text/html"), ("evil.svg", "image/svg+xml"), ("evil.js", "text/javascript")]:
            res = self._submit(SimpleUploadedFile(name, b"<script>alert(1)</script>", content_type=ctype))
            self.assertEqual(res.status_code, 400, name)
        self.assertFalse(StudentProject.objects.filter(title="Packaged App").exists())

    def test_apk_package_is_accepted(self):
        import shutil

        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings

        with override_settings(MEDIA_ROOT="test-showcase-media"):
            try:
                res = self._submit(
                    SimpleUploadedFile("app.apk", b"PK\x03\x04", content_type="application/vnd.android.package-archive")
                )
            finally:
                shutil.rmtree("test-showcase-media", ignore_errors=True)
        self.assertEqual(res.status_code, 201)

    def test_media_serves_unsafe_types_as_downloads(self):
        import shutil
        import tempfile
        from pathlib import Path

        from django.test import override_settings

        media = tempfile.mkdtemp()
        try:
            (Path(media) / "page.html").write_text("<script>alert(1)</script>")
            (Path(media) / "photo.png").write_bytes(b"\x89PNG\r\n\x1a\n")
            with override_settings(MEDIA_ROOT=media):
                html = self.client.get("/media/page.html")
                png = self.client.get("/media/photo.png")
            self.assertEqual(html["Content-Type"], "application/octet-stream")
            self.assertTrue(html["Content-Disposition"].startswith("attachment"))
            self.assertEqual(png["Content-Type"], "image/png")
            self.assertFalse(png.get("Content-Disposition", "").startswith("attachment"))
            html.close()
            png.close()
        finally:
            shutil.rmtree(media, ignore_errors=True)
