from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from config.uploads import validate_uploaded_file

from .models import MediaKind, PublicPublication, PublisherType

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_VIDEO_BYTES = 50 * 1024 * 1024  # 50 MB
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_VIDEO_EXTS = {".mp4", ".webm", ".mov", ".m4v"}


class PublicPublicationSerializer(serializers.ModelSerializer):
    publisher_type_label = serializers.CharField(source="get_publisher_type_display", read_only=True)
    media_kind_label = serializers.CharField(source="get_media_kind_display", read_only=True)
    image_url = serializers.SerializerMethodField()
    video_url = serializers.SerializerMethodField()

    class Meta:
        model = PublicPublication
        fields = [
            "id",
            "title",
            "slug",
            "publisher_type",
            "publisher_type_label",
            "publisher_name",
            "summary",
            "media_kind",
            "media_kind_label",
            "image_url",
            "video_url",
            "external_link",
            "is_pinned",
            "is_sample",
            "published_at",
        ]

    def get_image_url(self, obj: PublicPublication) -> str | None:
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url

    def get_video_url(self, obj: PublicPublication) -> str | None:
        if not obj.video:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.video.url) if request else obj.video.url


class PublicationUploadSerializer(serializers.Serializer):
    title = serializers.CharField(min_length=3, max_length=180, trim_whitespace=True)
    publisher_type = serializers.ChoiceField(choices=PublisherType.choices)
    publisher_name = serializers.CharField(min_length=2, max_length=140, trim_whitespace=True)
    summary = serializers.CharField(max_length=1500, required=False, allow_blank=True, default="")
    media_kind = serializers.ChoiceField(choices=MediaKind.choices)
    image = serializers.ImageField(required=False, allow_null=True)
    video = serializers.FileField(required=False, allow_null=True)
    external_link = serializers.URLField(required=False, allow_blank=True, default="")
    is_pinned = serializers.BooleanField(default=False)

    def validate(self, data):
        kind = data["media_kind"]
        image = data.get("image")
        video = data.get("video")

        if kind == MediaKind.IMAGE:
            if not image:
                raise serializers.ValidationError({"image": "Select a poster or image file to upload."})
            err = validate_uploaded_file(
                image,
                label="Image",
                allowed_extensions=ALLOWED_IMAGE_EXTS,
                max_bytes=MAX_IMAGE_BYTES,
            )
            if err:
                raise serializers.ValidationError({"image": err})
        elif kind == MediaKind.VIDEO:
            if not video:
                raise serializers.ValidationError({"video": "Select a video file to upload."})
            err = validate_uploaded_file(
                video,
                label="Video",
                allowed_extensions=ALLOWED_VIDEO_EXTS,
                max_bytes=MAX_VIDEO_BYTES,
            )
            if err:
                raise serializers.ValidationError({"video": err})
        else:
            raise DjangoValidationError("Invalid media kind.")
        return data
