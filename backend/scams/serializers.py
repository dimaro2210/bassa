from rest_framework import serializers

from .models import (
    AccusedRole,
    Fee,
    FeeSchedule,
    PaymentChannel,
    RedFlag,
    SafetyCategory,
    SafetyReport,
    SafetyUrgency,
)


class SafetyReportSubmitSerializer(serializers.Serializer):
    category = serializers.ChoiceField(choices=SafetyCategory.choices)
    urgency = serializers.ChoiceField(choices=SafetyUrgency.choices, default=SafetyUrgency.STANDARD)
    accused_role = serializers.ChoiceField(choices=AccusedRole.choices, default=AccusedRole.PREFER_NOT_TO_SAY)
    location_or_department = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    description = serializers.CharField(min_length=10, max_length=3000, trim_whitespace=True)
    is_anonymous = serializers.BooleanField(default=True)
    contact_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    contact_email = serializers.EmailField(required=False, allow_blank=True, default="")
    contact_phone = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    # Spam trap: hidden from people.
    website = serializers.CharField(required=False, allow_blank=True, default="")

    default_error_messages = {"spam": "Your report could not be sent."}

    def validate_description(self, value: str) -> str:
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Write at least 10 characters so we know how to help.")
        return value

    def validate(self, data):
        if data.get("website"):
            self.fail("spam")
        return data


class SafetyReportStatusRequestSerializer(serializers.Serializer):
    tracking_id = serializers.CharField(max_length=40)


class SafetyReportStatusSerializer(serializers.ModelSerializer):
    """Public status payload only — never exposes report description or identity."""

    category_label = serializers.CharField(source="get_category_display")
    urgency_label = serializers.CharField(source="get_urgency_display")
    status_label = serializers.CharField(source="get_status_display")

    class Meta:
        model = SafetyReport
        fields = [
            "tracking_id",
            "category",
            "category_label",
            "urgency",
            "urgency_label",
            "status",
            "status_label",
            "public_response",
            "created_at",
            "updated_at",
        ]


class FeeSerializer(serializers.ModelSerializer):
    # Sent as a string so no precision is lost in JavaScript.
    amount_naira = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)

    class Meta:
        model = Fee
        fields = ["id", "name", "applies_to", "amount_naira", "notes"]


class FeeScheduleSerializer(serializers.ModelSerializer):
    fees = FeeSerializer(many=True, read_only=True)

    class Meta:
        model = FeeSchedule
        fields = [
            "session_label",
            "effective_date",
            "source",
            "verified_by",
            "last_verified",
            "is_sample",
            "fees",
        ]


class PaymentChannelSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentChannel
        fields = ["id", "name", "description", "url"]


class RedFlagSerializer(serializers.ModelSerializer):
    class Meta:
        model = RedFlag
        fields = ["id", "title", "explanation"]
