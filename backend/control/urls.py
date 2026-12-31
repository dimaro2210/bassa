from django.urls import path

from . import views, views_admins, views_alert, views_creative, views_electoral, views_software

urlpatterns = [
    path("overview/", views.control_overview, name="control-overview"),
    # Software Admin: Admin Account Management
    path("admins/", views_admins.manage_admins, name="control-admins"),
    path("admins/<int:pk>/", views_admins.manage_admin_detail, name="control-admin-detail"),
    # Creative Admin
    path("creative/blog/", views_creative.creative_blog, name="control-creative-blog"),
    path("creative/blog/<int:pk>/", views_creative.creative_blog_detail, name="control-creative-blog-detail"),
    path("creative/announcements/", views_creative.creative_announcements, name="control-creative-announcements"),
    path("creative/announcements/<int:pk>/", views_creative.creative_announcement_detail, name="control-creative-announcement-detail"),
    path("creative/guides/", views_creative.creative_guides, name="control-creative-guides"),
    path("creative/guides/<int:pk>/", views_creative.creative_guide_detail, name="control-creative-guide-detail"),
    path("creative/showcase/", views_creative.creative_showcase, name="control-creative-showcase"),
    path("creative/showcase/projects/<int:pk>/", views_creative.creative_showcase_project, name="control-creative-project"),
    path("creative/showcase/creatives/<int:pk>/", views_creative.creative_showcase_profile, name="control-creative-profile"),
    # Alert Admin
    path("alert/safety-reports/", views_alert.alert_safety_reports, name="control-alert-safety"),
    path("alert/safety-reports/<int:pk>/", views_alert.alert_safety_report_detail, name="control-alert-safety-detail"),
    path("alert/feedback/", views_alert.alert_feedback_list, name="control-alert-feedback"),
    path("alert/feedback/<int:pk>/", views_alert.alert_feedback_detail, name="control-alert-feedback-detail"),
    path("alert/scams/", views_alert.alert_scams_overview, name="control-alert-scams"),
    path("alert/red-flags/", views_alert.alert_red_flags, name="control-alert-redflags"),
    path("alert/red-flags/<int:pk>/", views_alert.alert_red_flags, name="control-alert-redflags-detail"),
    path("alert/channels/", views_alert.alert_channels, name="control-alert-channels"),
    path("alert/channels/<int:pk>/", views_alert.alert_channels, name="control-alert-channels-detail"),
    path("alert/fees/", views_alert.alert_fee_items, name="control-alert-fees"),
    path("alert/fees/<int:pk>/", views_alert.alert_fee_items, name="control-alert-fees-detail"),
    # Electoral Admin
    path("electoral/overview/", views_electoral.electoral_overview, name="control-electoral-overview"),
    path("electoral/config/", views_electoral.electoral_config, name="control-electoral-config"),
    path("electoral/elections/", views_electoral.electoral_create_election, name="control-electoral-create"),
    path("electoral/elections/<int:pk>/", views_electoral.electoral_election_detail, name="control-electoral-detail"),
    path("electoral/positions/", views_electoral.electoral_create_position, name="control-electoral-position"),
    path("electoral/applications/<int:pk>/", views_electoral.electoral_application_detail, name="control-electoral-app"),
    path("electoral/student-list/", views_electoral.electoral_student_list, name="control-electoral-student-list"),
    # Software Admin Exclusive
    path("software/publications/", views_software.software_publications, name="control-software-publications"),
    path("software/publications/<int:pk>/", views_software.software_publication_detail, name="control-software-pub-detail"),
    path("software/faculty/", views_software.software_faculty_overview, name="control-software-faculty"),
    path("software/site/", views_software.software_site_details, name="control-software-site"),
    path("software/leadership/", views_software.software_leadership_overview, name="control-software-leadership"),
    path("software/offices/<int:pk>/change-holder/", views_software.software_change_holder, name="control-software-change-holder"),
    path("software/offices/<int:pk>/end-tenure/", views_software.software_end_tenure, name="control-software-end-tenure"),
    path("software/privacy/", views_software.software_privacy_requests, name="control-software-privacy"),
    path("software/privacy/<int:pk>/", views_software.software_privacy_request_detail, name="control-software-privacy-detail"),
    path("software/audit/", views_software.software_audit_logs, name="control-software-audit"),
]
