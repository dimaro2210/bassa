from rest_framework import serializers

from .models import Fee, FeeSchedule, PaymentChannel, RedFlag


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
