from rest_framework import serializers

from .models import Guide, GuideStep


def owner_name(guide: Guide) -> str | None:
    owner = guide.owner
    return (owner.get_full_name() or owner.get_username()) if owner else None


class GuideSummarySerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display")
    owner = serializers.SerializerMethodField()
    is_stale = serializers.BooleanField(read_only=True)
    step_count = serializers.IntegerField(read_only=True, default=None)

    class Meta:
        model = Guide
        fields = [
            "title",
            "slug",
            "summary",
            "category",
            "category_label",
            "owner",
            "last_verified_at",
            "is_stale",
            "is_sample",
            "step_count",
        ]

    def get_owner(self, obj):
        return owner_name(obj)


class GuideStepSerializer(serializers.ModelSerializer):
    screenshot_url = serializers.SerializerMethodField()

    class Meta:
        model = GuideStep
        fields = ["id", "title", "body", "screenshot_url", "screenshot_alt"]

    def get_screenshot_url(self, obj):
        if not obj.screenshot:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.screenshot.url) if request else obj.screenshot.url


class GuideDetailSerializer(GuideSummarySerializer):
    steps = GuideStepSerializer(many=True, read_only=True)

    class Meta(GuideSummarySerializer.Meta):
        fields = GuideSummarySerializer.Meta.fields + ["steps"]


class VoteSerializer(serializers.Serializer):
    helpful = serializers.BooleanField()
