"""
Keeps uploaded files on Cloudinary, so they survive updates and restarts.

Pictures and videos are sent to people straight from Cloudinary, made smaller on
the way. Other files, and everything private (election papers, safety evidence),
have no public address: they only pass through /media/, where access is checked.
"""
import secrets
import time
import urllib.error
import urllib.request
from io import BytesIO
from pathlib import PurePosixPath
from urllib.parse import quote

import cloudinary
import cloudinary.uploader
from cloudinary.utils import cloudinary_url, private_download_url
from django.conf import settings
from django.core.files.base import File
from django.core.files.storage import Storage

FOLDER = "bassa"
IMAGES = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
VIDEOS = {".mp4", ".webm", ".mov", ".m4v"}
TIMEOUT = 60


class CloudinaryStorage(Storage):
    def __init__(self, private: bool = False):
        self.private = private
        key, _, rest = settings.CLOUDINARY_URL.removeprefix("cloudinary://").partition(":")
        secret, _, self.cloud = rest.partition("@")
        cloudinary.config(cloud_name=self.cloud, api_key=key, api_secret=secret, secure=True)

    def _kind(self, name: str) -> str:
        suffix = PurePosixPath(name).suffix.lower()
        if not self.private:
            if suffix in IMAGES:
                return "image"
            if suffix in VIDEOS:
                return "video"
        return "raw"

    def _address(self, name: str) -> dict:
        """What Cloudinary calls this file. It adds the ending of pictures and videos itself."""
        kind = self._kind(name)
        path = PurePosixPath(FOLDER, str(name).replace("\\", "/"))
        return {
            "public_id": str(path if kind == "raw" else path.with_suffix("")),
            "resource_type": kind,
            "type": "authenticated" if self.private else "upload",
        }

    def get_available_name(self, name, max_length=None):
        """Always a new name: a picture is kept by browsers for good, and two people may both send photo.jpg."""
        path = PurePosixPath(str(name).replace("\\", "/"))
        ending = f"_{secrets.token_hex(5)}{path.suffix.lower()}"
        room = (max_length or 100) - len(str(path.parent)) - len(ending) - 1
        return str(path.with_name(path.stem[: max(room, 1)] + ending))

    def _save(self, name, content):
        content.seek(0)
        address = self._address(name)
        cloudinary.uploader.upload(content, overwrite=False, timeout=TIMEOUT, **address)
        return name

    def _open(self, name, mode="rb"):
        address = self._address(name)
        link = private_download_url(
            address["public_id"],
            "" if address["resource_type"] == "raw" else PurePosixPath(name).suffix.lstrip("."),
            resource_type=address["resource_type"],
            type=address["type"],
            expires_at=int(time.time()) + 300,
        )
        try:
            with urllib.request.urlopen(link, timeout=TIMEOUT) as answer:
                return File(BytesIO(answer.read()), name=name)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                raise FileNotFoundError(name) from error
            raise

    def delete(self, name):
        cloudinary.uploader.destroy(invalidate=True, timeout=TIMEOUT, **self._address(name))

    def exists(self, name):
        address = self._address(name)
        link, _ = cloudinary_url(address.pop("public_id"), sign_url=self.private, force_version=False, **address)
        try:
            urllib.request.urlopen(urllib.request.Request(link, method="HEAD"), timeout=15).close()
        except urllib.error.HTTPError as error:
            return error.code != 404
        return True

    def url(self, name):
        kind = self._kind(name)
        if kind == "raw":
            return f"{settings.MEDIA_URL}{quote(str(name))}"
        path = quote(self._address(name)["public_id"])
        base = f"https://res.cloudinary.com/{self.cloud}/{kind}/upload"
        # Cloudinary remembers a "not found" for weeks. Raise this number to give every
        # picture an address it has not been asked for before.
        path = f"v2/{path}"
        if kind == "video":
            return f"{base}/{path}{PurePosixPath(name).suffix.lower()}"
        # The best format and quality for each phone. The page asks for a smaller
        # w_ where it shows a small picture: see frontend/src/lib/photoSize.ts.
        width = 400 if str(name).startswith("profiles/avatars/") else 1600
        return f"{base}/c_limit,f_auto,q_auto,w_{width}/{path}"
