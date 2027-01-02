from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from accounts.handles import ASSOCIATION, ASSOCIATION_LOGO
from config.mp4 import NotAVideo, look_inside
from config.uploads import validate_uploaded_file

from .models import OFFICIAL_TYPES, MediaKind, PublicPublication, PublisherType

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_PHOTOS = 10
MAX_VIDEO_BYTES = 25 * 1024 * 1024  # phones send about 8 MB for a minute
MAX_VIDEO_SECONDS = 60
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


class PhotosField(serializers.ListField):
    """One or more photos sent under the same name, with a plain message when one is not a photo."""

    child = serializers.ImageField()

    def run_child_validation(self, data):
        photos = []
        for number, item in enumerate(data, 1):
            try:
                photos.append(self.child.run_validation(item))
            except (serializers.ValidationError, DjangoValidationError) as error:
                raise serializers.ValidationError([f"Photo {number}: {serializers.as_serializer_error(error)['non_field_errors'][0]}"])
        return photos


def handles_of(mentions) -> list[str]:
    return [m.user.profile.handle for m in mentions if m.user.is_active and m.user.profile.handle]


class PublicPublicationSerializer(serializers.ModelSerializer):
    publisher_type_label = serializers.CharField(source="get_publisher_type_display", read_only=True)
    media_kind_label = serializers.CharField(source="get_media_kind_display", read_only=True)
    image_url = serializers.SerializerMethodField()
    images = serializers.SerializerMethodField()
    video_url = serializers.SerializerMethodField()
    author_followed = serializers.SerializerMethodField()
    social = serializers.SerializerMethodField()
    author_avatar_url = serializers.SerializerMethodField()
    author_handle = serializers.SerializerMethodField()
    mentions = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    views = serializers.SerializerMethodField()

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
            "images",
            "grid",
            "video_url",
            "video_until",
            "location",
            "external_link",
            "is_pinned",
            "is_sample",
            "is_published",
            "auto_title",
            "is_official",
            "author_avatar_url",
            "author_handle",
            "author_followed",
            "mentions",
            "is_mine",
            "views",
            "hidden_by_author",
            "edited_at",
            "published_at",
            "social",
        ]

    def get_author_handle(self, obj: PublicPublication) -> str | None:
        # Official posts speak for BASSA, and never say which admin typed them.
        if obj.is_official:
            return ASSOCIATION
        profile = getattr(obj.uploaded_by, "profile", None)
        return profile.handle if profile else None

    def get_author_followed(self, obj: PublicPublication) -> bool:
        """Whether the person reading follows the person who posted."""
        if "following" not in self.context:
            from accounts.follows import followed_ids, follows_association

            user = getattr(self.context.get("request"), "user", None)
            self.context["following"] = followed_ids(user)
            self.context["follows_bassa"] = follows_association(user)
        if obj.is_official:
            return self.context["follows_bassa"]
        return obj.uploaded_by_id in self.context["following"]

    def get_mentions(self, obj: PublicPublication) -> list[str]:
        """The @names in the text that belong to someone, so the page knows which to link."""
        named = getattr(obj, "named", None)
        if named is None:
            named = obj.mentions.filter(comment=None).select_related("user__profile")
        return handles_of(named)

    def get_author_avatar_url(self, obj: PublicPublication) -> str | None:
        """The poster's own photo. BASSA's own posts have the logo; another office's have none."""
        request = self.context.get("request")
        if obj.publisher_type == PublisherType.ASSOCIATION:
            return request.build_absolute_uri(ASSOCIATION_LOGO) if request else ASSOCIATION_LOGO
        profile = None if obj.is_official else getattr(obj.uploaded_by, "profile", None)
        if profile is None or not profile.avatar:
            return None
        return request.build_absolute_uri(profile.avatar.url) if request else profile.avatar.url

    def get_is_mine(self, obj: PublicPublication) -> bool:
        user = getattr(self.context.get("request"), "user", None)
        return bool(user and user.is_authenticated and obj.uploaded_by_id == user.pk)

    def get_views(self, obj: PublicPublication) -> int | None:
        """How many people saw it. For its author only."""
        if not self.get_is_mine(obj):
            return None
        known = self.context.get("views")
        return obj.views.count() if known is None else known.get(obj.pk, 0)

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

    def get_images(self, obj: PublicPublication) -> list[str]:
        """Every photo, in the order they were chosen."""
        if not obj.image:
            return []
        request = self.context.get("request")
        urls = [obj.image.url, *(photo.image.url for photo in obj.photos.all())]
        return [request.build_absolute_uri(url) for url in urls] if request else urls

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
    image = PhotosField(required=False, default=list)
    # With a video, the one photo is its cover.
    video = serializers.FileField(required=False, default=None)
    location = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    grid = serializers.IntegerField(min_value=2, max_value=6, default=4)
    external_link = serializers.URLField(required=False, allow_blank=True, default="")
    is_pinned = serializers.BooleanField(default=False)

    def validate_publisher_type(self, value):
        if value in OFFICIAL_TYPES and not self.context["is_manager"]:
            raise serializers.ValidationError("Only content managers can post official information.")
        return value

    def _check_video(self, video):
        problem = validate_uploaded_file(video, label="Video", allowed_extensions={".mp4"}, max_bytes=MAX_VIDEO_BYTES)
        if problem is None:
            try:
                seconds, has_place = look_inside(video)
            except NotAVideo:
                problem = "We could not read this video. Try another one."
            else:
                if seconds > MAX_VIDEO_SECONDS + 1:
                    problem = f"Videos can be up to {MAX_VIDEO_SECONDS} seconds."
                elif has_place:
                    problem = "This video says where it was filmed, so it was not posted. Choose it again in the app, which removes that."
        if problem:
            raise serializers.ValidationError({"video": problem})

    def validate(self, data):
        photos = data["image"]
        if data["video"] is not None:
            self._check_video(data["video"])
            if len(photos) > 1:
                raise serializers.ValidationError({"image": "A post can have one video or several photos, not both."})
        if len(photos) > MAX_PHOTOS:
            raise serializers.ValidationError({"image": f"Add up to {MAX_PHOTOS} photos."})
        for field, upload, extensions, limit in (
            *(("image", photo, ALLOWED_IMAGE_EXTS, MAX_IMAGE_BYTES) for photo in photos),
        ):
            error = upload and validate_uploaded_file(
                upload, label=field.title(), allowed_extensions=extensions, max_bytes=limit
            )
            if error:
                raise serializers.ValidationError({field: error})
        data["media_kind"] = MediaKind.VIDEO if data["video"] is not None else MediaKind.IMAGE if photos else MediaKind.TEXT

        if data["publisher_type"] in OFFICIAL_TYPES:
            if len(data["title"]) < 3:
                raise serializers.ValidationError({"title": "Official information needs a title."})
            if len(data["publisher_name"]) < 2:
                raise serializers.ValidationError({"publisher_name": "Say which office or body this comes from."})
        elif not (data["title"] or data["summary"] or photos or data["video"]):
            raise serializers.ValidationError({"summary": "Write something, or add a photo."})
        return data


class OwnPostSerializer(serializers.Serializer):
    """What an author may change on their own post."""

    summary = serializers.CharField(max_length=1500, required=False, allow_blank=True)
    hidden = serializers.BooleanField(required=False)
    location = serializers.CharField(max_length=80, required=False, allow_blank=True)


class PublicationManageSerializer(serializers.Serializer):
    is_pinned = serializers.BooleanField(required=False)
    is_published = serializers.BooleanField(required=False)
