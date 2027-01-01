"""Reads private settings from backend/.env, which git ignores. Real environment variables win."""
import os
from pathlib import Path


def load_env_file(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        name, found, value = line.strip().partition("=")
        name, value = name.strip(), value.strip().strip("\"'")
        # An empty value counts as unset: a running server passes on the blanks it
        # started with, which would hide what was filled in since.
        if found and not name.startswith("#") and not os.environ.get(name):
            os.environ[name] = value
