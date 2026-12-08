from django.urls import path

from . import views

urlpatterns = [
    path("current/", views.current_leaders, name="leaders-current"),
    path("past/", views.past_leaders, name="leaders-past"),
    path("offices/<slug:slug>/", views.office_history, name="office-history"),
    path("people/<int:pk>/", views.leader_profile, name="leader-profile"),
    path("alumni/", views.alumni_list, name="leadership-alumni"),
]
