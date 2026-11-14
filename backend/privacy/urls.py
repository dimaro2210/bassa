from django.urls import path

from . import views

urlpatterns = [
    path("requests/", views.create_request, name="privacy-request"),
]
