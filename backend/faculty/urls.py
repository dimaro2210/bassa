from django.urls import path

from . import views

urlpatterns = [
    path("faculty/", views.faculty_profile, name="faculty-profile"),
    path("contact/", views.site_contact, name="site-contact"),
    path("departments/", views.department_list, name="department-list"),
    path("departments/<slug:slug>/", views.department_detail, name="department-detail"),
    path("staff/", views.staff_list, name="staff-list"),
    path("staff/<int:pk>/", views.staff_detail, name="staff-detail"),
    path("announcements/", views.announcement_list, name="announcement-list"),
    path("constitution/", views.constitution, name="constitution"),
    path("stats/", views.stats, name="stats"),
    path("search/", views.search, name="search"),
]
