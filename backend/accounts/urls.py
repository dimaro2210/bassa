from django.urls import path

from . import follows, views

urlpatterns = [
    path("me/", views.me, name="auth-me"),
    path("login/", views.login_view, name="auth-login"),
    path("register-student/", views.register_student_view, name="auth-register-student"),
    path("verify-email/", views.verify_email_view, name="auth-verify-email"),
    path("resend-verification/", views.resend_verification_view, name="auth-resend-verification"),
    path("forgot-password/", views.forgot_password_view, name="auth-forgot-password"),
    path("reset-password/", views.reset_password_view, name="auth-reset-password"),
    path("complete-setup/", views.complete_setup_view, name="auth-complete-setup"),
    path("profile/", views.profile_view, name="auth-profile"),
    path("change-password/", views.change_password_view, name="auth-change-password"),
    path("notices/", follows.notices, name="auth-notices"),
    path("logout/", views.logout_view, name="auth-logout"),
]
