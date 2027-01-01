import tempfile
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase, override_settings
from django.utils import timezone

from .festive_logo import FestiveLogoMiddleware


class FestiveLogoTests(SimpleTestCase):
    def ask(self, when: datetime, path="/images/bassa-logo.webp", until="2027-01-07\n"):
        with tempfile.TemporaryDirectory() as dist, override_settings(FRONTEND_DIST_DIR=Path(dist)):
            folder = Path(dist) / "images/festive"
            folder.mkdir(parents=True)
            if until is not None:
                (folder / "until.txt").write_text(until)
            middleware = FestiveLogoMiddleware(lambda request: HttpResponse(request.path_info))
            with patch("django.utils.timezone.now", return_value=timezone.make_aware(when)):
                return middleware(RequestFactory().get(path))

    def test_the_cap_stays_until_the_last_minute(self):
        response = self.ask(datetime(2027, 1, 6, 23, 50))
        self.assertEqual(response.content, b"/images/festive/bassa-logo.webp")
        self.assertEqual(response["Cache-Control"], "public, max-age=600")

    def test_the_cap_is_gone_on_the_day(self):
        response = self.ask(datetime(2027, 1, 7, 0, 0))
        self.assertEqual(response.content, b"/images/bassa-logo.webp")
        self.assertNotIn("Cache-Control", response)

    def test_other_files_and_a_missing_date_change_nothing(self):
        self.assertEqual(self.ask(datetime(2027, 1, 2), "/images/campus.webp").content, b"/images/campus.webp")
        self.assertEqual(self.ask(datetime(2027, 1, 2), until=None).content, b"/images/bassa-logo.webp")
