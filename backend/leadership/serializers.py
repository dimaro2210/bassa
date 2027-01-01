from rest_framework import serializers

from accounts.access import can_see_contacts
from faculty.serializers import consented_photo_url

from .models import Alumnus, Leader, Office, Tenure


class HidesContacts:
    """Leaves phone and WhatsApp numbers empty unless the reader may see them."""

    def to_representation(self, obj):
        data = super().to_representation(obj)
        request = self.context.get("request")
        if not can_see_contacts(getattr(request, "user", None)):
            for field in ("phone", "whatsapp"):
                if field in data:
                    data[field] = ""
        return data


class LeaderRefSerializer(HidesContacts, serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()
    department = serializers.CharField(source="department.name", default=None)

    class Meta:
        model = Leader
        fields = ["id", "full_name", "department", "level", "photo_url", "phone", "whatsapp"]

    def get_photo_url(self, obj):
        return consented_photo_url(self.context.get("request"), obj.photo, obj.photo_consent)


class OfficeRefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Office
        fields = ["name", "slug"]


class TenureSerializer(serializers.ModelSerializer):
    leader = LeaderRefSerializer(read_only=True)
    office = OfficeRefSerializer(read_only=True)
    is_current = serializers.BooleanField(read_only=True)

    class Meta:
        model = Tenure
        fields = ["id", "office", "leader", "session_label", "start_date", "end_date", "is_current", "philosophy"]


class CurrentOfficeSerializer(serializers.ModelSerializer):
    current = serializers.SerializerMethodField()

    class Meta:
        model = Office
        fields = ["name", "slug", "description", "current"]

    def get_current(self, obj):
        tenures = getattr(obj, "current_tenures", [])
        return TenureSerializer(tenures[0], context=self.context).data if tenures else None


class OfficeHistorySerializer(serializers.ModelSerializer):
    history = TenureSerializer(many=True, read_only=True)

    class Meta:
        model = Office
        fields = ["name", "slug", "description", "is_active", "history"]


class LeaderDetailSerializer(LeaderRefSerializer):
    tenures = TenureSerializer(source="all_tenures", many=True, read_only=True)

    class Meta(LeaderRefSerializer.Meta):
        fields = LeaderRefSerializer.Meta.fields + ["bio", "tenures"]


class AlumnusSerializer(HidesContacts, serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()
    department = serializers.SerializerMethodField()

    class Meta:
        model = Alumnus
        fields = [
            "id",
            "full_name",
            "department",
            "graduation_year",
            "current_role",
            "organization",
            "former_office",
            "advice",
            "photo_url",
            "phone",
            "whatsapp",
            "linkedin_url",
            "is_featured",
            "is_sample",
        ]

    def get_photo_url(self, obj):
        return consented_photo_url(self.context.get("request"), obj.photo, obj.photo_consent)

    def get_department(self, obj):
        if obj.department is None:
            return None
        return {"name": obj.department.name, "slug": obj.department.slug}
