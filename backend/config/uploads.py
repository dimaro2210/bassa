"""Shared upload validation (size, extension whitelist, and file magic signatures)."""
import os

MAGIC_SIGNATURES: dict[str, tuple[bytes, ...]] = {
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
    ".gif": (b"GIF87a", b"GIF89a"),
    ".pdf": (b"%PDF",),
    ".zip": (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"),
    ".apk": (b"PK\x03\x04", b"PK\x05\x06"),
    ".aab": (b"PK\x03\x04", b"PK\x05\x06"),
    ".rar": (b"Rar!\x1a\x07\x00", b"Rar!\x1a\x07\x01\x00"),
    ".7z": (b"7z\xbc\xaf\x27\x1c",),
    ".webm": (b"\x1a\x45\xdf\xa3",),
}


def _matches_magic(ext: str, head: bytes) -> bool:
    if ext == ".webp":
        return len(head) >= 12 and head[:4] == b"RIFF" and head[8:12] == b"WEBP"
    if ext in {".mp4", ".m4v", ".mov"}:
        if len(head) < 8:
            return False
        atom = head[4:8]
        return atom in {b"ftyp", b"moov", b"mdat", b"wide", b"free", b"skip"}
    sigs = MAGIC_SIGNATURES.get(ext)
    if not sigs:
        return True
    return any(head.startswith(sig) for sig in sigs)


def validate_uploaded_file(
    uploaded_file,
    *,
    label: str,
    allowed_extensions: set[str],
    max_bytes: int,
) -> str | None:
    """Return a human-readable validation error string, or None when valid."""
    if uploaded_file is None:
        return None
    if uploaded_file.size > max_bytes:
        max_mb = max(1, max_bytes // (1024 * 1024))
        return f"{label} must be {max_mb} MB or smaller."
    ext = os.path.splitext(getattr(uploaded_file, "name", "") or "")[1].lower()
    if ext not in allowed_extensions:
        allowed_list = ", ".join(sorted(e.lstrip(".").upper() for e in allowed_extensions))
        return f"{label} must be one of: {allowed_list}."

    pos = uploaded_file.tell() if hasattr(uploaded_file, "tell") else None
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    head = uploaded_file.read(32)
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(pos if pos is not None else 0)

    if not _matches_magic(ext, head):
        return f"{label} file contents do not match its {ext} extension."
    return None
