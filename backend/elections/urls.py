from django.urls import path

from . import views

urlpatterns = [
    path("", views.elections_hub, name="elections-hub"),
    path("applications/", views.submit_application, name="elections-apply"),
    path("paystack/verify/", views.verify_paystack, name="elections-paystack-verify"),
    path("paystack/webhook/", views.paystack_webhook, name="elections-paystack-webhook"),
    path("my-applications/", views.my_applications, name="elections-my-applications"),
    path("positions/<int:position_id>/vote/", views.cast_vote, name="elections-vote"),
    path("<slug:slug>/", views.election_detail, name="elections-detail"),
]
