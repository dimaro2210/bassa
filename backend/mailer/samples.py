"""Made-up details for looking at and testing each design."""
from django.utils import timezone


def samples() -> dict[str, dict]:
    now = timezone.now()
    return {
        "verify_email": {"name": "Ada", "code": "482913", "minutes": 15},
        "reset_password": {"name": "Ada", "code": "730254", "minutes": 15},
        "welcome": {"name": "Ada", "steps": [
            {"title": "Say hello", "text": "Share your first post in Public Information.", "url": "https://example.com/publications"},
            {"title": "Speak up", "text": "Send an idea or complaint through Student Voice.", "url": "https://example.com/voice"},
            {"title": "Find help", "text": "Guides for registration, fees and results.", "url": "https://example.com/tutorials"}]},
        "membership": {"name": "Ada", "good": False, "alumni": False, "reason": "This matric number is not on the faculty list."},
        "help_reply": {"name": "Ada", "question": "I did not get my code.", "reply": "Please look in your spam folder. If it is not there, ask for another code."},
        "password_changed": {"when": now},
        "passkey_added": {"when": now, "device": "Android phone"},
        "account_deleted": {"name": "Ada", "when": now},
        "from_admin": {"subject": "About your post", "name": "Ada", "message": "Thank you for the photos.\n\nPlease add the date of the event."},
        "account_status": {"name": "Ada", "active": False, "when": now, "reason": "Posting links to a fake payment page."},
        "admin_login": {"role": "Electoral Admin", "name": "Ada Obi", "email": "ada@example.com", "password": "Sample-Only-000", "is_reset": False},
        "admin_invite": {"name": "Ada", "role": "Creative Admin", "does": "the feed, blog, notices, guides and showcase",
                         "has_account": True, "days": 7, "link": "https://example.com/invitation"},
        "admin_code": {"name": "Ada", "code": "615208", "minutes": 15},
        "security_alert": {"title": "Many failed logins", "message": "Someone tried the wrong password 10 times on one account.",
                           "facts": [("Account", "ada@example.com"), ("When", "1 January 2027, 14:05")],
                           "advice": "The account is locked for 15 minutes. Ask its owner if it was them."},
        "report": {"title": "Your week on BASSA", "period": "25 to 31 January 2027", "numbers": [
            [{"value": 412, "label": "Student accounts", "change": "38 new"}, {"value": 265, "label": "Active students", "change": "up from 231"}],
            [{"value": 74, "label": "Posts", "change": "12 official"}, {"value": 508, "label": "Comments", "change": ""}]],
            "activity": ["Creative admin published 3 notices", "Alert admin answered 9 messages"]},
        "urgent_report": {"code": "ALERT-7K3M-9QX2"},
        "overdue": {"items": [{"late": "2 days", "code": "BASSA-7K3M-9QX2", "kind": "Complaint"}, {"late": "5 hours", "code": "BASSA-4H8P-2WTC", "kind": "Suggestion"}]},
        "approvals": {"items": [{"title": "Lab Timer", "kind": "App", "by": "Tari Bello"}, {"title": "Ben Eze", "kind": "Photographer profile", "by": "Ben Eze"}]},
        "candidates": {"election": "Faculty Election 2026/2027", "items": [
            {"name": "Ada Obi", "office": "President", "todo": "Verify payment"}, {"name": "Tari Bello", "office": "PRO", "todo": "Screen application"}]},
        "candidate_update": {"election": "Faculty Election 2026/2027", "name": "Ada Obi", "office": "President", "stamp": "Approved",
                             "tone": "#15803d", "message": "Your name will be on the ballot. Good luck."},
        "privacy_request": {"reference": "BASSA-P-7K3M9Q"},
        "stale_guide": {"title": "How to register your courses", "checked": now},
    }
