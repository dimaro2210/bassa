from django.core import mail
from django.test import SimpleTestCase

from .samples import samples
from .service import KINDS, render, send


class EmailDesignTests(SimpleTestCase):
    def test_every_kind_has_its_own_design(self):
        self.assertEqual(set(samples()), set(KINDS))
        pages = {kind: render(kind, **context)[2] for kind, context in samples().items()}
        self.assertEqual(len(set(pages.values())), len(KINDS))
        for kind, page in pages.items():
            self.assertNotIn("{{", page, kind)
            self.assertLess(len(page), 100_000, kind)  # Gmail cuts longer ones off

    def test_plain_text_has_the_code_and_the_subject_does_not(self):
        for kind in ("verify_email", "reset_password"):
            context = samples()[kind]
            subject, text, _ = render(kind, **context)
            self.assertIn(context["code"], text)
            self.assertNotIn(context["code"], subject)

    def test_names_cannot_add_markup_or_headers(self):
        context = {**samples()["welcome"], "name": "<script>x</script>\nBcc: a@b.c"}
        subject, _, page = render("welcome", **context)
        self.assertNotIn("\n", subject)
        self.assertNotIn("<script>", page)

    def test_each_person_gets_a_separate_email_with_the_logo_inside(self):
        self.assertEqual(send("privacy_request", "a@x.ng", "b@x.ng", "a@x.ng", "", reference="R-1"), 2)
        self.assertEqual([m.to for m in mail.outbox], [["a@x.ng"], ["b@x.ng"]])
        raw = mail.outbox[0].message().as_string()
        self.assertIn("Content-ID: <logo>", raw)
        self.assertIn("multipart/related", raw)
