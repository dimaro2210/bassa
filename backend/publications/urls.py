from django.urls import path

from . import places, social, tagging, views

urlpatterns = [
    path("", views.list_publications, name="publications-list"),
    path("notifications/", views.publication_notifications, name="publications-notifications"),
    path("posts/<slug:slug>/", views.publication_detail, name="publications-detail"),
    path("posts/<slug:slug>/like/", social.set_like, name="publications-like"),
    path("posts/<slug:slug>/save/", social.set_save, name="publications-save"),
    path("posts/<slug:slug>/comments/", social.list_comments, name="publications-comments"),
    path("posts/<slug:slug>/comments/add/", social.add_comment, name="publications-comment-add"),
    path("comments/<int:pk>/", social.delete_comment, name="publications-comment-delete"),
    path("place/", places.find_place, name="publications-place"),
    path("views/", social.mark_seen_posts, name="publications-views"),
    path("people/", tagging.suggest_people, name="publications-people"),
    path("tags/", tagging.suggest_tags, name="publications-tags"),
    path("mentions/", tagging.my_mentions, name="publications-mentions"),
    path("stream/", views.publication_stream, name="publications-stream"),
    path("upload/", views.upload_publication, name="publications-upload"),
]
