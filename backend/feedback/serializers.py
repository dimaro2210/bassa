from rest_framework import serializers

from config.uploads import validate_uploaded_file

from .models import Category, FeedbackSubmission


class SubmitSerializer(serializers.Serializer):
    category = serializers.ChoiceField(choices=Category.choices)
    title = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    message = serializers.CharField(min_length=10, max_length=2000, trim_whitespace=True)
    is_anonymous = serializers.BooleanField(default=True)
    share_to_blog = serializers.BooleanField(required=False, default=False)
    image = serializers.ImageField(required=False, allow_null=True)
    contact_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    contact_email = serializers.EmailField(required=False, allow_blank=True, default="")
    reference = serializers.RegexField(r"^[a-z0-9-]{0,40}$", required=False, allow_blank=True, default="")
    # Spam trap: a hidden field that people never see or fill in.
    website = serializers.CharField(required=False, allow_blank=True, default="")

    default_error_messages = {"spam": "Your message could not be sent."}

    def validate_image(self, value):
        if not value:
            return value
        err = validate_uploaded_file(
            value,
            label="Picture",
            allowed_extensions={".jpg", ".jpeg", ".png", ".webp", ".gif"},
            max_bytes=5 * 1024 * 1024,
        )
        if err:
            raise serializers.ValidationError(err)
        return value

    def validate_message(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Write at least 10 characters so we can understand the issue.")
        return value

    def validate(self, data):
        if data.get("website"):
            self.fail("spam")
        return data


class StatusRequestSerializer(serializers.Serializer):
    tracking_id = serializers.CharField(max_length=40)


class StatusSerializer(serializers.ModelSerializer):
    """Only what a student may see. Never the message or contact details."""

    category_label = serializers.CharField(source="get_category_display")
    status_label = serializers.CharField(source="get_status_display")

    class Meta:
        model = FeedbackSubmission
        fields = [
            "tracking_id",
            "category",
            "category_label",
            "status",
            "status_label",
            "public_response",
            "created_at",
            "updated_at",
            "response_due_by",
        ]
