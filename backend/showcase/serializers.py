from rest_framework import serializers

from config.uploads import validate_uploaded_file
from faculty.models import Department
from faculty.serializers import consented_photo_url

from .models import AppCategory, CreativeCraft, CreativeProfile, StudentProject

# Files a browser cannot run as a web page. HTML, SVG and scripts are refused
# because /media/ is served from the site's own origin.
ALLOWED_PACKAGE_EXTENSIONS = {".apk", ".aab", ".zip", ".rar", ".7z", ".pdf"}


def _file_url(request, field) -> str | None:
    if not field:
        return None
    url = field.url
    return request.build_absolute_uri(url) if request else url


class StudentProjectSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    department = serializers.SerializerMethodField()
    icon_url = serializers.SerializerMethodField()
    banner_url = serializers.SerializerMethodField()
    download_file_url = serializers.SerializerMethodField()
    recommend_count = serializers.IntegerField(read_only=True, default=0)
    user_recommended = serializers.BooleanField(read_only=True, default=False)

    class Meta:
        model = StudentProject
        fields = [
            "id",
            "title",
            "tagline",
            "description",
            "category",
            "category_label",
            "builder_name",
            "department",
            "student_level",
            "tech_stack",
            "live_url",
            "download_url",
            "download_file_url",
            "source_url",
            "contact_whatsapp",
            "icon_url",
            "banner_url",
            "recommend_count",
            "user_recommended",
            "status",
            "status_label",
            "is_featured",
            "is_sample",
            "created_at",
        ]

    def get_department(self, obj):
        if obj.department is None:
            return None
        return {"name": obj.department.name, "slug": obj.department.slug}

    def get_icon_url(self, obj):
        return consented_photo_url(self.context.get("request"), obj.icon, obj.photo_consent)

    def get_banner_url(self, obj):
        return consented_photo_url(self.context.get("request"), obj.banner, obj.photo_consent)

    def get_download_file_url(self, obj):
        return _file_url(self.context.get("request"), obj.download_file)


class ProjectSubmitSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=140)
    tagline = serializers.CharField(max_length=180, required=False, allow_blank=True, default="")
    description = serializers.CharField(max_length=3000)
    category = serializers.ChoiceField(choices=AppCategory.choices, default=AppCategory.WEB)
    builder_name = serializers.CharField(max_length=160)
    department_slug = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    student_level = serializers.CharField(max_length=20, required=False, allow_blank=True, default="300L")
    tech_stack = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    live_url = serializers.URLField(required=False, allow_blank=True, default="")
    download_url = serializers.URLField(required=False, allow_blank=True, default="")
    source_url = serializers.URLField(required=False, allow_blank=True, default="")
    download_file = serializers.FileField(required=False, allow_null=True)
    contact_whatsapp = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    icon = serializers.ImageField(required=False, allow_null=True)
    photo_consent = serializers.BooleanField(required=False, default=True)

    def validate(self, attrs):
        has_link = any(
            [
                attrs.get("live_url"),
                attrs.get("download_url"),
                attrs.get("download_file"),
                attrs.get("source_url"),
            ]
        )
        if not has_link:
            raise serializers.ValidationError(
                "Include at least one live website URL, download link/package, or repository link."
            )
        dept_slug = attrs.pop("department_slug", "").strip()
        attrs["department"] = Department.objects.filter(slug=dept_slug).first() if dept_slug else None
        icon = attrs.get("icon")
        if icon:
            err = validate_uploaded_file(
                icon,
                label="App icon",
                allowed_extensions={".jpg", ".jpeg", ".png", ".webp", ".gif"},
                max_bytes=5 * 1024 * 1024,
            )
            if err:
                raise serializers.ValidationError({"icon": err})
        pkg = attrs.get("download_file")
        if pkg:
            err = validate_uploaded_file(
                pkg,
                label="Download file",
                allowed_extensions=ALLOWED_PACKAGE_EXTENSIONS,
                max_bytes=15 * 1024 * 1024,
            )
            if err:
                raise serializers.ValidationError({"download_file": err})
        return attrs


class CreativeProfileSerializer(serializers.ModelSerializer):
    craft_label = serializers.CharField(source="get_craft_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    department = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = CreativeProfile
        fields = [
            "id",
            "full_name",
            "brand_name",
            "craft",
            "craft_label",
            "department",
            "student_level",
            "bio",
            "avatar_url",
            "tiktok_handle",
            "instagram_handle",
            "youtube_url",
            "x_handle",
            "portfolio_url",
            "whatsapp",
            "status",
            "status_label",
            "is_featured",
            "is_sample",
            "created_at",
        ]

    def get_department(self, obj):
        if obj.department is None:
            return None
        return {"name": obj.department.name, "slug": obj.department.slug}

    def get_avatar_url(self, obj):
        return consented_photo_url(self.context.get("request"), obj.avatar, obj.photo_consent)


class CreativeSubmitSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=160)
    brand_name = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    craft = serializers.ChoiceField(choices=CreativeCraft.choices, default=CreativeCraft.GRAPHIC_DESIGN)
    department_slug = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    student_level = serializers.CharField(max_length=20, required=False, allow_blank=True, default="300L")
    bio = serializers.CharField(max_length=1200, required=False, allow_blank=True, default="")
    tiktok_handle = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    instagram_handle = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    youtube_url = serializers.URLField(required=False, allow_blank=True, default="")
    x_handle = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    portfolio_url = serializers.URLField(required=False, allow_blank=True, default="")
    whatsapp = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    avatar = serializers.ImageField(required=False, allow_null=True)
    photo_consent = serializers.BooleanField(required=False, default=True)

    def validate(self, attrs):
        has_contact = any(
            [
                attrs.get("tiktok_handle"),
                attrs.get("instagram_handle"),
                attrs.get("youtube_url"),
                attrs.get("x_handle"),
                attrs.get("portfolio_url"),
                attrs.get("whatsapp"),
            ]
        )
        if not has_contact:
            raise serializers.ValidationError(
                "Add at least one social media handle (TikTok, Instagram, X, YouTube, Portfolio) or WhatsApp number."
            )
        dept_slug = attrs.pop("department_slug", "").strip()
        attrs["department"] = Department.objects.filter(slug=dept_slug).first() if dept_slug else None
        avatar = attrs.get("avatar")
        if avatar and avatar.size > 5 * 1024 * 1024:
            raise serializers.ValidationError({"avatar": "Profile photo must be 5 MB or less."})
        return attrs
