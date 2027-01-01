from django.urls import path

from . import follows, views_people

urlpatterns = [
    path("<slug:handle>/", views_people.person, name="person"),
    path("<slug:handle>/follow/", follows.set_follow, name="person-follow"),
    path("<slug:handle>/followers/", follows.followers, name="person-followers"),
    path("<slug:handle>/following/", follows.following, name="person-following"),
]
