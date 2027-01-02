from django.urls import path

from . import closing, follows, invitations, passkeys, signup, views

urlpatterns = [
    path("me/", views.me, name="auth-me"),
    path("login/", views.login_view, name="auth-login"),
    path("signup/start/", signup.start, name="auth-signup-start"),
    path("signup/verify/", signup.verify, name="auth-signup-verify"),
    path("signup/finish/", signup.finish, name="auth-signup-finish"),
    path("username/", signup.username, name="auth-username"),
    path("membership/", signup.ask_membership, name="auth-membership"),
    path("verify-email/", views.verify_email_view, name="auth-verify-email"),
    path("resend-verification/", views.resend_verification_view, name="auth-resend-verification"),
    path("forgot-password/", views.forgot_password_view, name="auth-forgot-password"),
    path("reset-password/", views.reset_password_view, name="auth-reset-password"),
    path("complete-setup/", views.complete_setup_view, name="auth-complete-setup"),
    path("profile/", views.profile_view, name="auth-profile"),
    path("change-password/", views.change_password_view, name="auth-change-password"),
    path("invitations/", invitations.my_invitations, name="auth-invitations"),
    path("invitations/<int:pk>/", invitations.answer_invitation, name="auth-invitation-answer"),
    path("invitations/<int:pk>/confirm/", invitations.confirm_invitation, name="auth-invitation-confirm"),
    path("admin-code/", invitations.admin_code, name="auth-admin-code"),
    path("notices/", follows.notices, name="auth-notices"),
    path("passkeys/", passkeys.my_passkeys, name="auth-passkeys"),
    path("passkeys/add/", passkeys.start_adding, name="auth-passkey-add"),
    path("passkeys/add/finish/", passkeys.finish_adding, name="auth-passkey-add-finish"),
    path("passkeys/<int:pk>/", passkeys.remove_passkey, name="auth-passkey"),
    path("passkey-login/start/", passkeys.start_login, name="auth-passkey-login"),
    path("passkey-login/finish/", passkeys.finish_login, name="auth-passkey-login-finish"),
    path("delete-account/", closing.delete_my_account, name="auth-delete-account"),
    path("logout/", views.logout_view, name="auth-logout"),
]
