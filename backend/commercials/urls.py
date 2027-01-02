from django.urls import path

from . import views

urlpatterns = [
    path("now/", views.showing, name="commercials-now"),
    path("<int:pk>/count/", views.count, name="commercials-count"),
]
