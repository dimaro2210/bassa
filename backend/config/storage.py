"""Storage helpers separating public media from private sensitive documents."""
from django.conf import settings
from django.core.files.storage import default_storage, storages


def get_private_media_storage():
    """
    The closed side of Cloudinary or S3/R2 when one is set up, otherwise
    Django's default storage (local MEDIA_ROOT) in development and tests.
    """
    if settings.CLOUDINARY_URL or settings.S3_MEDIA_ENABLED:
        return storages["private_media"]
    return default_storage
