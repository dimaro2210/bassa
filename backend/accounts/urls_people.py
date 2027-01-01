from django.urls import path

from support.views import report_account

from . import follows, views_people

urlpatterns = [
    path("<slug:handle>/", views_people.person, name="person"),
    path("<slug:handle>/follow/", follows.set_follow, name="person-follow"),
    path("<slug:handle>/report/", report_account, name="person-report"),
    path("<slug:handle>/followers/", follows.followers, name="person-followers"),
    path("<slug:handle>/following/", follows.following, name="person-following"),
]
