from django.urls import path

from . import views

urlpatterns = [
    path("", views.list_publications, name="publications-list"),
    path("notifications/", views.publication_notifications, name="publications-notifications"),
    path("stream/", views.publication_stream, name="publications-stream"),
    path("upload/", views.upload_publication, name="publications-upload"),
]
