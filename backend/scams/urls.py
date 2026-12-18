from django.urls import path

from . import views

urlpatterns = [
    path("scams/", views.scam_awareness, name="scam-awareness"),
    path("scams/reports/", views.submit_safety_report, name="safety-report-submit"),
    path("scams/reports/status/", views.check_safety_report_status, name="safety-report-status"),
]
