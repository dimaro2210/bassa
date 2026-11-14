from django.urls import path

from . import views

urlpatterns = [
    path("", views.submit, name="feedback-submit"),
    path("status/", views.check_status, name="feedback-status"),
]
