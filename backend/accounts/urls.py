from django.urls import path

from . import views

urlpatterns = [
    path("me/", views.me, name="auth-me"),
    path("login/", views.login_view, name="auth-login"),
    path("register-student/", views.register_student_view, name="auth-register-student"),
    path("complete-setup/", views.complete_setup_view, name="auth-complete-setup"),
    path("profile/", views.profile_view, name="auth-profile"),
    path("change-password/", views.change_password_view, name="auth-change-password"),
    path("logout/", views.logout_view, name="auth-logout"),
]
