from django.urls import path

from . import social, views

urlpatterns = [
    path("", views.list_publications, name="publications-list"),
    path("notifications/", views.publication_notifications, name="publications-notifications"),
    path("posts/<slug:slug>/", views.publication_detail, name="publications-detail"),
    path("posts/<slug:slug>/like/", social.set_like, name="publications-like"),
    path("posts/<slug:slug>/save/", social.set_save, name="publications-save"),
    path("posts/<slug:slug>/comments/", social.list_comments, name="publications-comments"),
    path("posts/<slug:slug>/comments/add/", social.add_comment, name="publications-comment-add"),
    path("comments/<int:pk>/", social.delete_comment, name="publications-comment-delete"),
    path("stream/", views.publication_stream, name="publications-stream"),
    path("upload/", views.upload_publication, name="publications-upload"),
]
