"""Streaming upload reader with hard size limits."""

from __future__ import annotations

from fastapi import UploadFile

from app.core.config import Settings
from app.utils.filenames import sanitize_filename

_CHUNK_SIZE = 1024 * 1024


class UploadError(Exception):
    def __init__(self, message: str, status_code: int = 400, code: str = "upload_error") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


async def read_uploads(files: list[UploadFile], settings: Settings) -> list[tuple[str, bytes, str]]:
    """Read UploadFile objects in chunks, enforcing per-file and combined limits as data arrives."""
    if not files:
        raise UploadError("Select at least one file to upload.", 400, "missing_file")
    if len(files) > settings.max_files_per_job:
        raise UploadError(
            f"Too many files in one job. The maximum is {settings.max_files_per_job}.",
            400,
            "too_many_files",
        )
    results: list[tuple[str, bytes, str]] = []
    total = 0
    try:
        for index, upload in enumerate(files, start=1):
            filename = sanitize_filename(upload.filename, f"upload_{index}")
            content_type = (upload.content_type or "application/octet-stream").split(";")[0].strip().lower()
            buffer = bytearray()
            while True:
                chunk = await upload.read(_CHUNK_SIZE)
                if not chunk:
                    break
                if len(buffer) + len(chunk) > settings.max_upload_bytes:
                    raise UploadError(
                        f"'{filename}' exceeds the {settings.max_upload_mb} MB per-file limit.",
                        413,
                        "file_too_large",
                    )
                total += len(chunk)
                if total > settings.max_total_upload_bytes:
                    raise UploadError(
                        f"This upload exceeds the {settings.max_total_upload_mb} MB combined job limit.",
                        413,
                        "total_size_exceeded",
                    )
                buffer.extend(chunk)
            if not buffer:
                raise UploadError(f"'{filename}' is empty.", 400, "empty_file")
            results.append((filename, bytes(buffer), content_type))
    finally:
        for upload in files:
            try:
                await upload.close()
            except Exception:
                pass
    return results
