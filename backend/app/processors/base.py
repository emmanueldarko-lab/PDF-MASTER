"""Shared processor types and error handling."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from app.core.config import Settings


class ProcessingError(Exception):
    """A user-facing processing failure with a stable machine-readable code."""

    def __init__(self, message: str, code: str = "processing_failed", status_code: int = 422) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


@dataclass(slots=True)
class InputFile:
    filename: str
    data: bytes
    content_type: str = "application/octet-stream"
    page_count: int = 0


@dataclass
class ProcessContext:
    settings: Settings
    progress_cb: Callable[[int, str], None] | None = None

    def report(self, percent: int, message: str = "") -> None:
        if self.progress_cb:
            try:
                self.progress_cb(max(0, min(99, int(percent))), message)
            except Exception:  # progress updates must never break processing
                pass


@dataclass
class ProcessResult:
    data: bytes
    filename: str
    content_type: str
    metadata: dict[str, Any] = field(default_factory=dict)
