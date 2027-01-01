from rest_framework import serializers

from .models import BlogCategory, BlogPost


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = BlogCategory
        fields = ["name", "slug"]


class PostSummarySerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    author = serializers.CharField(source="byline", read_only=True)
    cover_url = serializers.SerializerMethodField()
    author_avatar_url = serializers.SerializerMethodField()
    author_subtitle = serializers.SerializerMethodField()
    author_handle = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    is_student_post = serializers.SerializerMethodField()

    class Meta:
        model = BlogPost
        fields = [
            "title",
            "slug",
            "excerpt",
            "category",
            "author",
            "author_avatar_url",
            "author_subtitle",
            "author_handle",
            "is_mine",
            "is_student_post",
            "published_at",
            "cover_url",
            "cover_alt",
            "is_sample",
        ]

    def get_cover_url(self, obj):
        if not obj.cover_image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.cover_image.url) if request else obj.cover_image.url

    def get_author_avatar_url(self, obj):
        if not obj.author_id:
            return None
        profile = getattr(obj.author, "profile", None)
        if not profile or not profile.avatar:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(profile.avatar.url) if request else profile.avatar.url

    def get_author_subtitle(self, obj):
        if obj.author_id:
            sp = getattr(obj.author, "student_profile", None)
            if sp:
                dept = sp.department.name if sp.department else "FBAS"
                return f"{sp.level} · {dept}"
        if obj.category_id and obj.category.slug == "campus-voices":
            return "Student Voice"
        return "BASSA Editorial"

    def get_author_handle(self, obj):
        """Only when the byline is the person's own name: a post signed for a team stays the team's."""
        if not obj.author_id or obj.author_display:
            return None
        return getattr(getattr(obj.author, "profile", None), "handle", None)

    def get_is_mine(self, obj):
        request = self.context.get("request")
        return bool(request and request.user.is_authenticated and obj.author_id == request.user.id)

    def get_is_student_post(self, obj):
        return bool(obj.category_id and obj.category.slug == "campus-voices")


class PostDetailSerializer(PostSummarySerializer):
    paragraphs = serializers.SerializerMethodField()

    class Meta(PostSummarySerializer.Meta):
        fields = PostSummarySerializer.Meta.fields + ["paragraphs"]

    def get_paragraphs(self, obj):
        # Plain text only: split on blank lines; the frontend renders text, never HTML.
        return [part.strip() for part in obj.body.replace("\r\n", "\n").split("\n\n") if part.strip()]
