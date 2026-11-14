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

    class Meta:
        model = BlogPost
        fields = ["title", "slug", "excerpt", "category", "author", "published_at", "cover_url", "cover_alt", "is_sample"]

    def get_cover_url(self, obj):
        if not obj.cover_image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.cover_image.url) if request else obj.cover_image.url


class PostDetailSerializer(PostSummarySerializer):
    paragraphs = serializers.SerializerMethodField()

    class Meta(PostSummarySerializer.Meta):
        fields = PostSummarySerializer.Meta.fields + ["paragraphs"]

    def get_paragraphs(self, obj):
        # Plain text only: split on blank lines; the frontend renders text, never HTML.
        return [part.strip() for part in obj.body.replace("\r\n", "\n").split("\n\n") if part.strip()]
