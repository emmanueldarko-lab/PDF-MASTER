"""Filename sanitising, safe HTTP headers and archive helpers."""

from __future__ import annotations

import io
import re
import unicodedata
import zipfile
from pathlib import Path
from urllib.parse import quote

_UNSAFE = re.compile(r"[^\w\s.\-()]+", re.UNICODE)
_SPACES = re.compile(r"\s+")


def sanitize_filename(filename: str | None, fallback: str = "document") -> str:
    """Return a safe display filename (no path components, control chars or traversal)."""
    raw = unicodedata.normalize("NFKC", str(filename or ""))
    raw = raw.replace("\\", "/").split("/")[-1]
    raw = "".join(ch for ch in raw if ch.isprintable() and ch not in '\r\n\t"<>|:*?')
    raw = _UNSAFE.sub("_", raw).strip(" .")
    raw = _SPACES.sub(" ", raw)
    if not raw or raw in {".", ".."}:
        return fallback
    if len(raw) > 140:
        stem, dot, suffix = raw.rpartition(".")
        if dot and len(suffix) <= 10:
            raw = stem[: 140 - len(suffix) - 1] + "." + suffix
        else:
            raw = raw[:140]
    return raw


def stem_of(filename: str, fallback: str = "document") -> str:
    safe = sanitize_filename(filename, fallback)
    stem = Path(safe).stem.strip(" .")
    return stem[:80] or fallback


def content_disposition(filename: str) -> str:
    safe = sanitize_filename(filename)
    ascii_fallback = safe.encode("ascii", "ignore").decode("ascii") or "download"
    ascii_fallback = ascii_fallback.replace('"', "")
    return f"attachment; filename=\"{ascii_fallback}\"; filename*=UTF-8''{quote(safe, safe='')}"


def build_zip(entries: list[tuple[str, bytes]]) -> bytes:
    """Create a deflated ZIP archive. Entry names are de-duplicated and sanitised."""
    buffer = io.BytesIO()
    used: dict[str, int] = {}
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for name, payload in entries:
            safe = sanitize_filename(name, "file")
            stem, dot, suffix = safe.rpartition(".")
            base = safe if dot else stem
            ext = f".{suffix}" if dot else ""
            count = used.get(safe, 0)
            used[safe] = count + 1
            if count:
                safe = f"{base}_{count + 1}{ext}"
            archive.writestr(safe, payload)
    return buffer.getvalue()


def human_size(num_bytes: int) -> str:
    value = float(max(0, num_bytes))
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1024 or unit == "GB":
            return f"{value:.0f} {unit}" if unit == "B" else f"{value:.1f} {unit}"
        value /= 1024
    return f"{value:.1f} GB"
