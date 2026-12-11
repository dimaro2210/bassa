from django.urls import path

from . import views

urlpatterns = [
    path("", views.showcase_hub, name="showcase-hub"),
    path("my-submissions/", views.my_submissions, name="showcase-my-submissions"),
    path("projects/submit/", views.submit_project, name="showcase-project-submit"),
    path("projects/<int:pk>/recommend/", views.toggle_recommend_project, name="showcase-project-recommend"),
    path("creatives/submit/", views.submit_creative, name="showcase-creative-submit"),
]
