"""OCR PDF: Tesseract OCR producing searchable PDFs and/or plain text."""

from __future__ import annotations

import io

from pypdf import PdfReader, PdfWriter

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import (
    clamp_int,
    ocr_image_to_pdf,
    ocr_image_to_text,
    open_pdf,
    render_page_image,
    render_pixel_budget,
    require_tesseract,
    single_input,
    validate_language,
)
from app.utils.filenames import build_zip, stem_of

PDF_MIME = "application/pdf"


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    output = str(options.get("output") or "searchable_pdf").strip().lower()
    if output not in {"searchable_pdf", "txt", "both"}:
        raise ProcessingError("Invalid OCR output. Choose searchable PDF, TXT or both.", "invalid_option", 400)
    dpi = clamp_int(options.get("dpi"), 220, 150, min(300, ctx.settings.ocr_max_dpi))
    lang = validate_language(options.get("lang"), ctx.settings)
    require_tesseract(ctx.settings)

    doc = open_pdf(source.data)
    writer = PdfWriter()
    text_pages: list[str] = []
    pdf_pages = 0
    try:
        render_pixel_budget(doc, dpi)
        total = doc.page_count
        for index, page in enumerate(doc, start=1):
            ctx.report(5 + int((index - 1) / max(total, 1) * 88), f"Running OCR on page {index} of {total}")
            image = render_page_image(page, dpi, grayscale=False)
            if output in {"searchable_pdf", "both"}:
                page_pdf = ocr_image_to_pdf(image, lang)
                reader = PdfReader(io.BytesIO(page_pdf))
                if reader.pages:
                    writer.add_page(reader.pages[0])
                    pdf_pages += 1
            if output == "txt":
                text_pages.append(ocr_image_to_text(image, lang))
    finally:
        doc.close()

    ctx.report(95, "Finalising OCR output")
    stem = stem_of(source.filename, "document")
    metadata = {"pages": total, "dpi": dpi, "language": lang, "output": output, "searchable": output != "txt"}

    if output == "searchable_pdf":
        if pdf_pages < 1:
            raise ProcessingError("OCR did not produce any pages.", "ocr_failed", 422)
        buffer = io.BytesIO()
        writer.write(buffer)
        return ProcessResult(
            data=buffer.getvalue(),
            filename=f"{stem}_searchable.pdf",
            content_type=PDF_MIME,
            metadata=metadata,
        )

    if output == "txt":
        combined = "\n\n".join(text_pages).strip()
        if not combined:
            raise ProcessingError("OCR did not detect any text in this PDF.", "no_text", 422)
        metadata["characters"] = len(combined)
        return ProcessResult(
            data=combined.encode("utf-8"),
            filename=f"{stem}_ocr.txt",
            content_type="text/plain; charset=utf-8",
            metadata=metadata,
        )

    # Both: build the searchable PDF, then extract its OCR text layer for the TXT file.
    if pdf_pages < 1:
        raise ProcessingError("OCR did not produce any pages.", "ocr_failed", 422)
    pdf_buffer = io.BytesIO()
    writer.write(pdf_buffer)
    pdf_bytes = pdf_buffer.getvalue()
    import fitz

    text_pages = []
    try:
        merged = fitz.open(stream=pdf_bytes, filetype="pdf")
        for page in merged:
            text_pages.append(page.get_text("text", sort=True).strip())
        merged.close()
    except Exception:
        pass
    combined = "\n\n".join(part for part in text_pages if part).strip()
    archive = build_zip(
        [
            (f"{stem}_searchable.pdf", pdf_bytes),
            (f"{stem}_ocr.txt", combined.encode("utf-8")),
        ]
    )
    metadata["characters"] = len(combined)
    return ProcessResult(
        data=archive,
        filename=f"{stem}_ocr.zip",
        content_type="application/zip",
        metadata=metadata,
    )
