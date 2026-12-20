"""PDF to Text: selectable text extraction with optional OCR, exported as TXT or DOCX."""

from __future__ import annotations

import io
import re

from docx import Document as DocxDocument
from docx.shared import Pt

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import (
    ocr_image_to_text,
    open_pdf,
    render_page_image,
    require_tesseract,
    single_input,
    tesseract_available,
    validate_language,
)
from app.utils.filenames import stem_of

_BLANK_LINES = re.compile(r"\n{3,}")


def _clean_text(text: str) -> str:
    lines = [line.rstrip() for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    return _BLANK_LINES.sub("\n\n", "\n".join(lines)).strip()


def _build_docx(title: str, pages: list[str]) -> bytes:
    document = DocxDocument()
    normal = document.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)
    document.core_properties.title = title
    document.add_heading(title, level=0)
    multi = len(pages) > 1
    for index, page_text in enumerate(pages, start=1):
        if multi:
            document.add_heading(f"Page {index}", level=2)
        paragraphs = [part.strip() for part in re.split(r"\n\s*\n", page_text) if part.strip()]
        if not paragraphs and page_text.strip():
            paragraphs = [page_text.strip()]
        for paragraph in paragraphs:
            document.add_paragraph(paragraph.replace("\n", " "))
        if not paragraphs:
            document.add_paragraph("")
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    export_format = str(options.get("format") or "txt").strip().lower()
    if export_format not in {"txt", "docx"}:
        raise ProcessingError("Unsupported text export format. Choose TXT or DOCX.", "invalid_option", 400)
    ocr_mode = str(options.get("ocr_mode") or "auto").strip().lower()
    if ocr_mode not in {"auto", "always", "never"}:
        raise ProcessingError("Invalid OCR mode. Choose auto, always or never.", "invalid_option", 400)

    doc = open_pdf(source.data)
    try:
        pages: list[str] = []
        ocr_pages = 0
        total = doc.page_count
        for index, page in enumerate(doc):
            ctx.report(5 + int(index / max(total, 1) * 80), f"Reading page {index + 1} of {total}")
            if ocr_mode == "always":
                require_tesseract(ctx.settings)
                lang = validate_language(ctx.settings.ocr_default_language, ctx.settings)
                image = render_page_image(page, 220, grayscale=True)
                text = _clean_text(ocr_image_to_text(image, lang))
                ocr_pages += 1
            else:
                text = _clean_text(page.get_text("text", sort=True))
                if not text and ocr_mode == "auto":
                    if not tesseract_available(ctx.settings):
                        raise ProcessingError(
                            "This PDF has no selectable text, so OCR is required — but the OCR engine "
                            "(Tesseract) is not available on this server.",
                            "ocr_unavailable",
                            503,
                        )
                    require_tesseract(ctx.settings)
                    lang = validate_language(ctx.settings.ocr_default_language, ctx.settings)
                    image = render_page_image(page, 220, grayscale=True)
                    text = _clean_text(ocr_image_to_text(image, lang))
                    ocr_pages += 1
            pages.append(text)
    finally:
        doc.close()

    combined = "\n\n".join(page for page in pages if page).strip()
    if not combined:
        raise ProcessingError("No readable text was found in this PDF.", "no_text", 422)

    stem = stem_of(source.filename, "document")
    metadata = {
        "pages": len(pages),
        "characters": len(combined),
        "words": len(combined.split()),
        "ocr_pages": ocr_pages,
        "format": export_format,
    }
    if export_format == "docx":
        return ProcessResult(
            data=_build_docx(stem, pages),
            filename=f"{stem}.docx",
            content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            metadata=metadata,
        )
    return ProcessResult(
        data=combined.encode("utf-8"),
        filename=f"{stem}.txt",
        content_type="text/plain; charset=utf-8",
        metadata=metadata,
    )
