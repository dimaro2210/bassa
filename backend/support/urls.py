from django.urls import path

from . import views

urlpatterns = [
    path("help/", views.ask_for_help, name="support-help"),
    path("help/mine/", views.my_messages, name="support-help-mine"),
]
