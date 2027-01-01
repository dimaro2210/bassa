from rest_framework import serializers

from config.uploads import validate_uploaded_file

from .models import OFFICIAL_TYPES, MediaKind, PublicPublication, PublisherType

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_VIDEO_BYTES = 50 * 1024 * 1024  # 50 MB
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_VIDEO_EXTS = {".mp4", ".webm", ".mov", ".m4v"}


def handles_of(mentions) -> list[str]:
    return [m.user.profile.handle for m in mentions if m.user.is_active and m.user.profile.handle]


class PublicPublicationSerializer(serializers.ModelSerializer):
    publisher_type_label = serializers.CharField(source="get_publisher_type_display", read_only=True)
    media_kind_label = serializers.CharField(source="get_media_kind_display", read_only=True)
    image_url = serializers.SerializerMethodField()
    video_url = serializers.SerializerMethodField()
    social = serializers.SerializerMethodField()
    author_avatar_url = serializers.SerializerMethodField()
    author_handle = serializers.SerializerMethodField()
    mentions = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()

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
            "is_published",
            "auto_title",
            "is_official",
            "author_avatar_url",
            "author_handle",
            "mentions",
            "is_mine",
            "published_at",
            "social",
        ]

    def get_author_handle(self, obj: PublicPublication) -> str | None:
        profile = None if obj.is_official else getattr(obj.uploaded_by, "profile", None)
        return profile.handle if profile else None

    def get_mentions(self, obj: PublicPublication) -> list[str]:
        """The @names in the text that belong to someone, so the page knows which to link."""
        named = getattr(obj, "named", None)
        if named is None:
            named = obj.mentions.filter(comment=None).select_related("user__profile")
        return handles_of(named)

    def get_author_avatar_url(self, obj: PublicPublication) -> str | None:
        """The poster's own photo. Official posts speak for a body, not a person."""
        profile = None if obj.is_official else getattr(obj.uploaded_by, "profile", None)
        if profile is None or not profile.avatar:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(profile.avatar.url) if request else profile.avatar.url

    def get_is_mine(self, obj: PublicPublication) -> bool:
        user = getattr(self.context.get("request"), "user", None)
        return bool(user and user.is_authenticated and obj.uploaded_by_id == user.pk)

    def get_social(self, obj: PublicPublication) -> dict:
        """Likes and comments. Views listing many posts pass them in with social_context()."""
        from .social import social_state

        known = self.context.get("social", {}).get(obj.pk)
        return known or social_state(obj, self.context.get("request"))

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
    """A new post. `context["is_manager"]` decides who may post official information."""

    title = serializers.CharField(max_length=180, required=False, allow_blank=True, default="")
    publisher_type = serializers.ChoiceField(choices=PublisherType.choices, default=PublisherType.STUDENT)
    publisher_name = serializers.CharField(max_length=140, required=False, allow_blank=True, default="")
    summary = serializers.CharField(max_length=1500, required=False, allow_blank=True, default="")
    image = serializers.ImageField(required=False, allow_null=True)
    video = serializers.FileField(required=False, allow_null=True)
    external_link = serializers.URLField(required=False, allow_blank=True, default="")
    is_pinned = serializers.BooleanField(default=False)

    def validate_publisher_type(self, value):
        if value in OFFICIAL_TYPES and not self.context["is_manager"]:
            raise serializers.ValidationError("Only content managers can post official information.")
        return value

    def validate(self, data):
        image, video = data.get("image"), data.get("video")
        if image and video:
            raise serializers.ValidationError({"image": "Add a photo or a video, not both."})
        for field, upload, extensions, limit in (
            ("image", image, ALLOWED_IMAGE_EXTS, MAX_IMAGE_BYTES),
            ("video", video, ALLOWED_VIDEO_EXTS, MAX_VIDEO_BYTES),
        ):
            error = upload and validate_uploaded_file(
                upload, label=field.title(), allowed_extensions=extensions, max_bytes=limit
            )
            if error:
                raise serializers.ValidationError({field: error})
        data["media_kind"] = MediaKind.IMAGE if image else MediaKind.VIDEO if video else MediaKind.TEXT

        if data["publisher_type"] in OFFICIAL_TYPES:
            if len(data["title"]) < 3:
                raise serializers.ValidationError({"title": "Official information needs a title."})
            if len(data["publisher_name"]) < 2:
                raise serializers.ValidationError({"publisher_name": "Say which office or body this comes from."})
        elif not (data["title"] or data["summary"] or image or video):
            raise serializers.ValidationError({"summary": "Write something, or add a photo or video."})
        return data


class PublicationManageSerializer(serializers.Serializer):
    is_pinned = serializers.BooleanField(required=False)
    is_published = serializers.BooleanField(required=False)
