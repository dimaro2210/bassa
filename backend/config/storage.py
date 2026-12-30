"""Storage helpers separating public media from private sensitive documents."""
from django.conf import settings
from django.core.files.storage import default_storage, storages


def get_private_media_storage():
    """
    Use S3/R2 private signed URLs when object storage is enabled in production,
    falling back to Django's default storage (local MEDIA_ROOT) in dev/tests.
    """
    if getattr(settings, "S3_MEDIA_ENABLED", False):
        return storages["private_media"]
    return default_storage
