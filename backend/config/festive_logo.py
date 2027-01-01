"""
Shows the logo with the Christmas cap until the date in
frontend/public/images/festive/until.txt, then the plain one, with no deploy.

The cap versions have the same names as the plain ones. To use them again, put a
new date in that file. The cap is gone from the start of that day, Lagos time.
"""
from datetime import date, datetime, time
from pathlib import Path

from django.conf import settings
from django.utils import timezone

FOLDER = "/images/festive/"
LOGOS = {f"/images/{name}" for name in ("bassa-logo.webp", "favicon.png", "icon-192.png", "icon-512.png")}


def last_day() -> date | None:
    try:
        return date.fromisoformat((Path(settings.FRONTEND_DIST_DIR) / "images/festive/until.txt").read_text().strip())
    except (OSError, ValueError):
        return None


class FestiveLogoMiddleware:
    """Goes before WhiteNoise, which then serves the file with the cap."""

    def __init__(self, get_response):
        self.get_response = get_response
        self.until = last_day()

    def __call__(self, request):
        if self.until is None or request.path_info not in LOGOS or timezone.localdate() >= self.until:
            return self.get_response(request)
        request.path_info = FOLDER + request.path_info.rsplit("/", 1)[1]
        response = self.get_response(request)
        # Browsers must not keep the cap past its last day.
        end = timezone.make_aware(datetime.combine(self.until, time.min))
        left = int((end - timezone.now()).total_seconds())
        response["Cache-Control"] = f"public, max-age={max(0, min(left, 3600))}"
        return response
