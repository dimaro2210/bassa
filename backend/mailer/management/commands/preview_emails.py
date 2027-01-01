"""
Write every email design, filled with made-up details, to one page. Sends nothing.

    python manage.py preview_emails emails.html
"""
import base64
from html import escape
from pathlib import Path

from django.core.management.base import BaseCommand

from mailer.samples import samples
from mailer.service import LOGO, render


class Command(BaseCommand):
    help = "Save a page showing every email design."

    def add_arguments(self, parser):
        parser.add_argument("path")

    def handle(self, *args, **options):
        logo = "data:image/png;base64," + base64.b64encode(LOGO.read_bytes()).decode()
        parts = []
        for kind, context in samples().items():
            subject, _, page = render(kind, logo=logo, **context)
            parts.append(f'<section><h2>{escape(subject)}</h2><iframe title="{escape(subject)}" srcdoc="{escape(page)}"></iframe></section>')
        Path(options["path"]).write_text(
            '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BASSA emails</title>'
            "<style>body{margin:0;padding:24px;font-family:Segoe UI,Arial,sans-serif;background:#fff;color:#1c1c1a}main{display:grid;gap:32px;"
            "grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));align-items:start}h2{font-size:16px;margin:0 0 8px}"
            "iframe{width:100%;height:640px;border:1px solid #d9ddd5;border-radius:12px}</style><h1>BASSA emails</h1><main>"
            + "".join(parts)
            + "</main><script>for(const f of document.querySelectorAll('iframe')){const fit=()=>f.style.height=f.contentDocument.documentElement.scrollHeight+'px';"
            "f.onload=fit;if(f.contentDocument?.readyState==='complete')fit()}</script>",
            encoding="utf-8",
        )
        self.stdout.write(f"Saved {len(parts)} designs.")
