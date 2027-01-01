"""Tells a candidate when their payment or application is decided."""
from mailer.service import notify

GREEN, RED = "#15803d", "#b91c1c"
# The most important change is told when two happen at once.
NEWS = (
    ("screening_status", "APPROVED", "Approved", GREEN, "You have passed screening."),
    ("screening_status", "REJECTED", "Not approved", RED, "You did not pass screening. Ask the Electoral admin if you have questions."),
    ("payment_status", "PAID", "Payment confirmed", GREEN, "Your form payment has been received. Screening comes next."),
    ("payment_status", "FAILED", "Payment failed", RED, "Your form payment could not be confirmed. Please check it and try again."),
)


def tell_candidate(application, before: dict) -> None:
    if application.applicant is None or not application.applicant.email:
        return
    for field, value, stamp, tone, message in NEWS:
        if getattr(application, field) == value and before[field] != value:
            if stamp == "Approved":
                message += (
                    " Your name will be on the ballot. Good luck." if application.payment_status == "PAID"
                    else " Your name goes on the ballot once your form payment is confirmed."
                )
            notify(
                "candidate_update", application.applicant.email,
                election=application.position.election.title, office=application.position.title,
                name=application.full_name, stamp=stamp, tone=tone, message=message,
            )
            return
