from rest_framework import serializers

from .models import (
    Announcement,
    ConstitutionVersion,
    Department,
    FacultyProfile,
    HistoryEvent,
    Programme,
    StaffMember,
)


def consented_photo_url(request, image_field, consent: bool) -> str | None:
    """Return a photo URL only when consent is recorded (NDPA 2023)."""
    if not consent or not image_field:
        return None
    url = image_field.url
    return request.build_absolute_uri(url) if request else url


class DepartmentRefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ["name", "slug"]


class StaffSummarySerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(read_only=True)
    department = DepartmentRefSerializer(read_only=True)
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = StaffMember
        fields = ["id", "display_name", "position", "is_hod", "department", "photo_url"]

    def get_photo_url(self, obj):
        return consented_photo_url(self.context.get("request"), obj.photo, obj.photo_consent)


class StaffDetailSerializer(StaffSummarySerializer):
    class Meta(StaffSummarySerializer.Meta):
        fields = StaffSummarySerializer.Meta.fields + [
            "official_email",
            "official_phone",
            "tenure_start",
            "tenure_end",
            "bio",
        ]


class ProgrammeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Programme
        fields = ["id", "name", "award", "duration_years"]


class DepartmentListSerializer(serializers.ModelSerializer):
    hod = serializers.SerializerMethodField()
    staff_count = serializers.IntegerField(read_only=True)
    programme_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Department
        fields = ["name", "slug", "matric_code", "short_description", "hod", "staff_count", "programme_count"]

    def get_hod(self, obj):
        hods = getattr(obj, "current_hods", None)
        hod = hods[0] if hods else None
        return StaffSummarySerializer(hod, context=self.context).data if hod else None


class DepartmentDetailSerializer(serializers.ModelSerializer):
    hod = serializers.SerializerMethodField()
    programmes = ProgrammeSerializer(many=True, read_only=True)
    staff = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = [
            "name",
            "slug",
            "short_description",
            "overview",
            "contact_email",
            "contact_phone",
            "office_location",
            "hod",
            "programmes",
            "staff",
        ]

    def _staff(self, obj):
        return getattr(obj, "published_staff", [])

    def get_hod(self, obj):
        hod = next((s for s in self._staff(obj) if s.is_hod and not s.tenure_end), None)
        return StaffSummarySerializer(hod, context=self.context).data if hod else None

    def get_staff(self, obj):
        return StaffSummarySerializer(self._staff(obj), many=True, context=self.context).data


class HistoryEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = HistoryEvent
        fields = ["id", "year", "title", "description"]


class FacultyProfileSerializer(serializers.ModelSerializer):
    dean_photo_url = serializers.SerializerMethodField()

    class Meta:
        model = FacultyProfile
        fields = [
            "name",
            "association_name",
            "tagline",
            "overview",
            "vision",
            "mission",
            "dean_name",
            "dean_message",
            "dean_photo_url",
            "updated_at",
        ]

    def get_dean_photo_url(self, obj):
        return consented_photo_url(
            self.context.get("request"), obj.dean_photo, obj.dean_photo_consent
        )


class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Announcement
        fields = ["id", "title", "body", "published_at"]


class ConstitutionSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = ConstitutionVersion
        fields = ["title", "version_label", "version_date", "file_url", "table_of_contents"]

    def get_file_url(self, obj):
        if not obj.file:
            return None
        # The PDF that comes with the site is part of the site, so no disk or upload can lose it.
        ours = obj.file.name.startswith("constitution/BASSA_Constitution")
        link = "/docs/BASSA_Constitution.pdf" if ours else obj.file.url
        request = self.context.get("request")
        return request.build_absolute_uri(link) if request else link
