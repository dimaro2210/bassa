"""BASSA's own first posts, with their posters."""
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile

from publications.models import MediaKind, PublicPublication, PublisherType
from publications.services import create_publication

LAGOS = ZoneInfo("Africa/Lagos")
POSTS = (
    {
        "title": "BASSA Back to School Picnic: We’re Outside 1.0",
        "photo": "picnic.jpg",
        "at": datetime(2026, 12, 31, 16, 0, tzinfo=LAGOS),
        "summary": """BASSA, we’re outside 1.0! 🌿🎉

We’re kicking off the semester with a back-to-school picnic. Come ready for games, dancing, karaoke, comedy, and a chance to meet new faces and catch up with friends.

Freshers and returning students, this one’s for you!

Stay tuned for the date, time, and venue. We can’t wait to see you there! 💚""",
    },
    {
        "title": "Happy New Year 2027",
        "photo": "new-year.webp",
        "at": datetime(2027, 1, 1, 14, 25, tzinfo=LAGOS),
        "summary": """Happy New Year, BASSA family! 🎉❤️

From the Faculty Executives: we wish you all a prosperous, successful and fulfilling New Year. May 2027 bring greater achievements, good health, joy and divine favour to us all.

Thank you for every class, every project and every memory in 2026. Let's make this year even better, together.

Tag a coursemate and tell us your number one goal for 2027 👇

@bassa #HappyNewYear #BASSA #NewYear2027 #UATFBAS #BasicAndAppliedSciences""",
    },
    {
        "title": "Introducing the BASSA Digital Platform",
        "photo": "platform-cover.jpg",
        "video": "platform.mp4",
        "summary": """📢 IMPORTANT ANNOUNCEMENT TO ALL BASSA STUDENTS

Dear BASSAites,

As part of our commitment to building a more connected, organised, and digitally accessible association, I am pleased to introduce the BASSA digital platform.

I encourage every student of the Faculty of Basic and Applied Science to familiarise themselves with the platform.

The platform is designed to strengthen communication, improve access to information, and bring our students closer together through a unified digital space.

Please note that account registration and full access to the platform will be available soon. We kindly ask everyone to stay informed and anticipate the official launch.

This is another step towards building a smarter, stronger, and more connected BASSA community.

Together, let's take BASSA to the next level!

Thank you.

Signed,
Dimaro T. Godsgift
Faculty President
Faculty of Basic and Applied Science
University of Africa, Toru-Orua.

#BASSA #BASSADigital #UATFBAS #BasicAndAppliedScience #UAT #ToruOrua #SmarterBASSA #ComingSoon""",
    },
)


def _file(name: str) -> ContentFile:
    return ContentFile((Path(__file__).parent / name).read_bytes(), name=name)


def publish_first_posts() -> int:
    """Post them as BASSA, unless they are there already. A Super admin can edit or delete them."""
    author = get_user_model().objects.filter(is_superuser=True, is_active=True).order_by("id").first()
    made = 0
    for post in POSTS:
        if PublicPublication.objects.filter(title=post["title"]).exists():
            continue
        photo = _file(post["photo"])
        video = _file(post["video"]) if "video" in post else None  # the photo is then its cover
        publication = create_publication(
            title=post["title"], summary=post["summary"], photos=[photo], video=video,
            media_kind=MediaKind.VIDEO if video else MediaKind.IMAGE,
            publisher_type=PublisherType.ASSOCIATION, publisher_name="BASSA", uploaded_by=author,
        )
        if "at" in post:
            PublicPublication.objects.filter(pk=publication.pk).update(published_at=post["at"])
        made += 1
    return made
