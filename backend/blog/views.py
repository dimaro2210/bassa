"""
Public blog API.

* GET /api/blog/?category=&page=   published posts, 9 per page (S19)
* GET /api/blog/<slug>/            one post and up to 3 related posts (S20)
"""
from django.core.paginator import EmptyPage, Paginator
from django.http import Http404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from . import services
from .serializers import CategorySerializer, PostDetailSerializer, PostSummarySerializer

PAGE_SIZE = 9


@api_view(["GET"])
def post_list(request):
    category = request.query_params.get("category", "")[:60]
    paginator = Paginator(services.published_posts(category), PAGE_SIZE)
    try:
        number = max(1, int(request.query_params.get("page", 1)))
        page = paginator.page(number)
    except (ValueError, EmptyPage):
        page = paginator.page(paginator.num_pages or 1) if paginator.count else None
    return Response(
        {
            "categories": CategorySerializer(services.categories(), many=True).data,
            "results": PostSummarySerializer(page.object_list if page else [], many=True, context={"request": request}).data,
            "page": page.number if page else 1,
            "pages": paginator.num_pages if paginator.count else 1,
            "count": paginator.count,
        }
    )


@api_view(["GET"])
def post_detail(request, slug: str):
    post = services.get_published_post(slug)
    if post is None:
        raise Http404("Post not found.")
    context = {"request": request}
    data = PostDetailSerializer(post, context=context).data
    data["related"] = PostSummarySerializer(services.related_posts(post), many=True, context=context).data
    return Response(data)
