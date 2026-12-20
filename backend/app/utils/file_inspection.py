"""Content-based file inspection. Extensions and client MIME types are never trusted."""

from __future__ import annotations

import io
import warnings
from dataclasses import dataclass

import fitz  # PyMuPDF
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG"}
MAX_IMAGE_PIXELS = 80_000_000
MAX_IMAGE_SIDE = 12_000


class FileValidationError(Exception):
    def __init__(self, message: str, code: str = "invalid_file") -> None:
        super().__init__(message)
        self.message = message
        self.code = code


@dataclass(slots=True)
class PdfInfo:
    page_count: int
    encrypted: bool
    title: str | None = None
    width: float = 0.0
    height: float = 0.0


@dataclass(slots=True)
class ImageInfo:
    width: int
    height: int
    format: str
    mode: str


def looks_like_pdf(data: bytes) -> bool:
    return b"%PDF-" in data[:1024]


def inspect_pdf(data: bytes, *, allow_encrypted: bool = False) -> PdfInfo:
    if len(data) < 8 or not looks_like_pdf(data):
        raise FileValidationError("The file is not a valid PDF document.", "invalid_pdf")
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as exc:
        raise FileValidationError("The PDF is damaged or cannot be opened.", "invalid_pdf") from exc
    try:
        if not doc.is_pdf:
            raise FileValidationError("The file is not a valid PDF document.", "invalid_pdf")
        encrypted = bool(doc.needs_pass)
        if encrypted:
            if not allow_encrypted:
                raise FileValidationError(
                    "This PDF is password protected. Use the Protect PDF tool to unlock it first.",
                    "pdf_password_protected",
                )
            return PdfInfo(page_count=0, encrypted=True, title=None)
        pages = int(doc.page_count)
        if pages < 1:
            raise FileValidationError("The PDF contains no pages.", "empty_pdf")
        first = doc[0]
        return PdfInfo(
            page_count=pages,
            encrypted=False,
            title=(doc.metadata or {}).get("title") or None,
            width=float(first.rect.width),
            height=float(first.rect.height),
        )
    finally:
        doc.close()


def inspect_image(data: bytes) -> ImageInfo:
    if len(data) < 16:
        raise FileValidationError("The image file is empty or damaged.", "invalid_image")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as img:
                fmt = (img.format or "").upper()
                if fmt not in ALLOWED_IMAGE_FORMATS:
                    raise FileValidationError(
                        "Only JPG, JPEG and PNG images are supported.", "unsupported_image"
                    )
                width, height = img.size
                mode = img.mode
                img.verify()
    except FileValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise FileValidationError("The image file is damaged or not a supported image.", "invalid_image") from exc
    except Image.DecompressionBombWarning as exc:
        raise FileValidationError("The image dimensions are too large to process safely.", "image_too_large") from exc
    if width < 1 or height < 1:
        raise FileValidationError("The image has invalid dimensions.", "invalid_image")
    if width > MAX_IMAGE_SIDE or height > MAX_IMAGE_SIDE or width * height > MAX_IMAGE_PIXELS:
        raise FileValidationError("The image dimensions are too large to process safely.", "image_too_large")
    # Full decode check catches truncated payloads that pass verify().
    try:
        with Image.open(io.BytesIO(data)) as img:
            img.load()
    except Exception as exc:
        raise FileValidationError("The image file is damaged or incomplete.", "invalid_image") from exc
    return ImageInfo(width=width, height=height, format=fmt, mode=mode)
