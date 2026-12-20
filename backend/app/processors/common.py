"""Low-level helpers shared by PDF processors."""

from __future__ import annotations

import io
import re
import shutil
from pathlib import Path

import fitz  # PyMuPDF
import pytesseract
from pypdf import PdfReader

from app.core.config import Settings
from app.processors.base import InputFile, ProcessingError

_LANG_PATTERN = re.compile(r"^[a-z]{3,4}(?:\+[a-z]{3,4}){0,3}$")


def open_pdf(data: bytes) -> fitz.Document:
    """Open a decrypted PDF with PyMuPDF, raising a friendly error when locked or corrupt."""
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as exc:
        raise ProcessingError("The PDF is damaged or cannot be opened.", "invalid_pdf", 400) from exc
    if not doc.is_pdf:
        doc.close()
        raise ProcessingError("The file is not a valid PDF document.", "invalid_pdf", 400)
    if doc.needs_pass:
        doc.close()
        raise ProcessingError(
            "This PDF is password protected. Unlock it with Protect PDF first, then try again.",
            "pdf_password_protected",
            400,
        )
    if doc.page_count < 1:
        doc.close()
        raise ProcessingError("The PDF contains no pages.", "empty_pdf", 400)
    return doc


def pdf_reader(data: bytes, *, allow_encrypted: bool = False) -> PdfReader:
    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
    except Exception as exc:
        raise ProcessingError("The PDF is damaged or cannot be opened.", "invalid_pdf", 400) from exc
    if reader.is_encrypted and not allow_encrypted:
        raise ProcessingError(
            "This PDF is password protected. Unlock it with Protect PDF first, then try again.",
            "pdf_password_protected",
            400,
        )
    return reader


def clamp_int(value: object, default: int, low: int, high: int) -> int:
    try:
        number = int(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        number = default
    return max(low, min(high, number))


def parse_bool(value: object, default: bool) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        lowered = value.strip().lower()
        if lowered in {"1", "true", "yes", "on"}:
            return True
        if lowered in {"0", "false", "no", "off"}:
            return False
    if value is None:
        return default
    return bool(value)


def parse_page_groups(expr: object, total_pages: int, *, empty_means_all: bool = True) -> list[tuple[str, list[int]]]:
    """Parse '1-3, 5, 8-10' into labelled zero-based page groups, preserving order."""
    if total_pages < 1:
        raise ProcessingError("The PDF contains no pages.", "empty_pdf", 400)
    text = str(expr or "").strip().lower()
    if not text:
        if empty_means_all:
            return [("all", list(range(total_pages)))]
        raise ProcessingError("Enter at least one page or range.", "invalid_page_range", 400)
    if text == "all":
        return [("all", list(range(total_pages)))]
    if len(text) > 1000:
        raise ProcessingError("The page range is too long.", "invalid_page_range", 400)
    groups: list[tuple[str, list[int]]] = []
    seen: set[int] = set()
    for raw_part in text.split(","):
        part = raw_part.strip()
        if not part:
            continue
        match = re.fullmatch(r"(\d+)\s*(?:-\s*(\d+))?", part)
        if not match:
            raise ProcessingError(
                "Invalid page range. Use formats like 1-3, 5 or 8-10.", "invalid_page_range", 400
            )
        start = int(match.group(1))
        end = int(match.group(2) or start)
        if start < 1 or end < 1 or start > total_pages or end > total_pages:
            raise ProcessingError(
                f"Page range '{part}' is outside this {total_pages}-page PDF.", "invalid_page_range", 400
            )
        if start > end:
            raise ProcessingError(f"Page range '{part}' starts after it ends.", "invalid_page_range", 400)
        pages: list[int] = []
        for page_no in range(start, end + 1):
            if page_no in seen:
                raise ProcessingError(f"Page {page_no} appears more than once.", "invalid_page_range", 400)
            seen.add(page_no)
            pages.append(page_no - 1)
        groups.append((f"{start}-{end}" if end > start else str(start), pages))
    if not groups:
        raise ProcessingError("Enter at least one page or range.", "invalid_page_range", 400)
    return groups


def parse_page_selection(expr: object, total_pages: int, *, empty_means_all: bool = True) -> list[int]:
    groups = parse_page_groups(expr, total_pages, empty_means_all=empty_means_all)
    pages: list[int] = []
    for _label, group in groups:
        pages.extend(group)
    return pages


def configure_tesseract(settings: Settings) -> None:
    cmd = (settings.tesseract_cmd or "tesseract").strip()
    if cmd and cmd != "tesseract":
        pytesseract.pytesseract.tesseract_cmd = cmd


def tesseract_available(settings: Settings) -> bool:
    cmd = (settings.tesseract_cmd or "tesseract").strip()
    if not cmd:
        return False
    if shutil.which(cmd):
        return True
    path = Path(cmd)
    return path.is_file()


def require_tesseract(settings: Settings) -> None:
    configure_tesseract(settings)
    if not tesseract_available(settings):
        raise ProcessingError(
            "The OCR engine (Tesseract) is not available on this server. Install Tesseract or set TESSERACT_CMD.",
            "ocr_unavailable",
            503,
        )


def validate_language(lang: object, settings: Settings) -> str:
    value = str(lang or settings.ocr_default_language or "eng").strip().lower()
    if not _LANG_PATTERN.match(value):
        raise ProcessingError("Invalid OCR language code.", "invalid_language", 400)
    return value


def render_page_image(page: fitz.Page, dpi: int, *, grayscale: bool = False):
    """Render a PDF page to a Pillow image."""
    from PIL import Image

    pix = page.get_pixmap(dpi=dpi, colorspace=fitz.csGRAY if grayscale else fitz.csRGB, alpha=False)
    return Image.open(io.BytesIO(pix.tobytes("png")))


def render_pixel_budget(doc: fitz.Document, dpi: int, limit: int = 180_000_000) -> None:
    """Refuse rendering jobs that would need unreasonable memory/time."""
    total = 0.0
    for page in doc:
        total += (page.rect.width * page.rect.height) * (dpi / 72.0) ** 2
        if total > limit:
            raise ProcessingError(
                f"This PDF is too large to render at {dpi} DPI in one job. Lower the DPI or split the PDF first.",
                "render_limit_exceeded",
                413,
            )


def ocr_image_to_text(image, lang: str) -> str:
    try:
        return pytesseract.image_to_string(image, lang=lang, config="--psm 3").strip()
    except pytesseract.TesseractNotFoundError as exc:
        raise ProcessingError("The OCR engine (Tesseract) is not available on this server.", "ocr_unavailable", 503) from exc
    except pytesseract.TesseractError as exc:
        message = str(exc)
        if "Failed loading language" in message or "tessdata" in message:
            raise ProcessingError(
                f"OCR language data '{lang}' is not installed on the server.", "ocr_language_unavailable", 503
            ) from exc
        raise ProcessingError("OCR failed while reading this page.", "ocr_failed", 422) from exc


def ocr_image_to_pdf(image, lang: str) -> bytes:
    try:
        return bytes(pytesseract.image_to_pdf_or_hocr(image, extension="pdf", lang=lang, config="--psm 3"))
    except pytesseract.TesseractNotFoundError as exc:
        raise ProcessingError("The OCR engine (Tesseract) is not available on this server.", "ocr_unavailable", 503) from exc
    except pytesseract.TesseractError as exc:
        message = str(exc)
        if "Failed loading language" in message or "tessdata" in message:
            raise ProcessingError(
                f"OCR language data '{lang}' is not installed on the server.", "ocr_language_unavailable", 503
            ) from exc
        raise ProcessingError("OCR failed while reading this page.", "ocr_failed", 422) from exc


def page_count_of(data: bytes) -> int:
    doc = open_pdf(data)
    try:
        return doc.page_count
    finally:
        doc.close()


def single_input(files: list[InputFile]) -> InputFile:
    if not files:
        raise ProcessingError("Select a file to continue.", "missing_file", 400)
    return files[0]
