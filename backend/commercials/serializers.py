from rest_framework import serializers

from config.mp4 import NotAVideo, look_inside
from config.uploads import validate_uploaded_file

from .models import Commercial


def _address(request, file) -> str | None:
    return request.build_absolute_uri(file.url) if file else None


class CommercialSerializer(serializers.ModelSerializer):
    """Reads and checks a commercial. `for_admin` in the context adds what only admins see."""

    image_url = serializers.SerializerMethodField()
    video_url = serializers.SerializerMethodField()

    class Meta:
        model = Commercial
        fields = [
            "id", "title", "text", "image", "video", "image_url", "video_url", "button", "link",
            "audience", "often", "starts_at", "ends_at", "is_on", "views", "taps", "created_at",
        ]
        read_only_fields = ["views", "taps", "created_at"]
        extra_kwargs = {"image": {"write_only": True}, "video": {"write_only": True}}

    def get_image_url(self, obj):
        return _address(self.context["request"], obj.image)

    def get_video_url(self, obj):
        return _address(self.context["request"], obj.video)

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not self.context.get("for_admin"):
            return {k: data[k] for k in ("id", "title", "text", "image_url", "video_url", "button", "link", "often")}
        return data

    def validate_link(self, value):
        value = value.strip()
        if value and not value.startswith("https://") and not (value.startswith("/") and not value.startswith(("//", "/\\"))):
            raise serializers.ValidationError("Use a page of this site, such as /voting, or an address that starts with https://")
        return value

    def validate_image(self, value):
        if value:
            problem = validate_uploaded_file(value, label="Picture", allowed_extensions={".jpg", ".jpeg", ".png", ".webp"}, max_bytes=10 * 1024 * 1024)
            if problem:
                raise serializers.ValidationError(problem)
        return value

    def validate_video(self, value):
        if value:
            problem = validate_uploaded_file(value, label="Video", allowed_extensions={".mp4"}, max_bytes=25 * 1024 * 1024)
            if problem is None:
                try:
                    seconds, _ = look_inside(value)
                    problem = "Videos can be up to 60 seconds." if seconds > 61 else None
                except NotAVideo:
                    problem = "We could not read this video. Try another one."
            if problem:
                raise serializers.ValidationError(problem)
        return value

    def validate(self, data):
        def now(field):
            return data.get(field, getattr(self.instance, field, None))

        if now("ends_at") and now("ends_at") <= now("starts_at") if now("starts_at") else False:
            raise serializers.ValidationError({"ends_at": "The end must be after the start."})
        if bool(now("button")) != bool(now("link")):
            raise serializers.ValidationError({"link": "A button needs both its words and its link."})
        return data
