from django.urls import path

from . import views

urlpatterns = [
    path("scams/", views.scam_awareness, name="scam-awareness"),
]
