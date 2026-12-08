from django.urls import path

from . import views

urlpatterns = [
    path("me/", views.me, name="auth-me"),
    path("login/", views.login_view, name="auth-login"),
    path("register-student/", views.register_student_view, name="auth-register-student"),
    path("logout/", views.logout_view, name="auth-logout"),
]
