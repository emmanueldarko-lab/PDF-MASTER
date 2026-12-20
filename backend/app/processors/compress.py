"""PDF compression with three levels: lossless cleanup, image optimisation and strong rasterisation."""

from __future__ import annotations

import io

import fitz  # PyMuPDF
from PIL import Image

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import open_pdf, single_input
from app.utils.filenames import stem_of

PDF_MIME = "application/pdf"
_LEVELS = {"low", "medium", "high"}


def _structural_save(doc: fitz.Document) -> bytes:
    return doc.tobytes(garbage=4, deflate=True, deflate_images=True, deflate_fonts=True, clean=True)


def _medium_compress(doc: fitz.Document) -> bytes:
    # PyMuPDF 1.24+ can downsample and recompress embedded images in place.
    rewrite = getattr(doc, "rewrite_images", None)
    if callable(rewrite):
        try:
            rewrite(dpi_threshold=180, dpi_target=110, quality=65)
        except Exception:
            pass
    return _structural_save(doc)


def _strong_compress(doc: fitz.Document, ctx: ProcessContext) -> bytes:
    """Rasterise pages to compressed JPEGs. Text becomes non-selectable but stays readable."""
    out = fitz.open()
    try:
        total = doc.page_count
        for index, page in enumerate(doc):
            ctx.report(10 + int(index / max(total, 1) * 80), f"Recompressing page {index + 1} of {total}")
            pix = page.get_pixmap(dpi=110, colorspace=fitz.csRGB, alpha=False)
            image = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
            buffer = io.BytesIO()
            image.save(buffer, format="JPEG", quality=50, optimize=True, progressive=True)
            new_page = out.new_page(width=page.rect.width, height=page.rect.height)
            new_page.insert_image(new_page.rect, stream=buffer.getvalue())
        return out.tobytes(garbage=4, deflate=True, clean=True)
    finally:
        out.close()


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    level = str(options.get("level") or "medium").strip().lower()
    if level not in _LEVELS:
        raise ProcessingError("Invalid compression level. Choose low, medium or high.", "invalid_option", 400)

    doc = open_pdf(source.data)
    try:
        ctx.report(8, "Analysing document structure")
        if level == "low":
            compressed = _structural_save(doc)
        elif level == "medium":
            compressed = _medium_compress(doc)
        else:
            compressed = _strong_compress(doc, ctx)
        pages = doc.page_count
    finally:
        doc.close()

    original_size = len(source.data)
    output_size = len(compressed)
    # Never return a larger file; if optimisation did not help, keep the original bytes.
    if output_size >= original_size:
        final_bytes = source.data
        output_size = original_size
        saved = 0
    else:
        final_bytes = compressed
        saved = original_size - output_size
    savings_percent = round(saved / original_size * 100, 1) if original_size else 0.0

    stem = stem_of(source.filename, "document")
    return ProcessResult(
        data=final_bytes,
        filename=f"{stem}_compressed.pdf",
        content_type=PDF_MIME,
        metadata={
            "level": level,
            "pages": pages,
            "input_size": original_size,
            "output_size": output_size,
            "savings_bytes": saved,
            "savings_percent": savings_percent,
            "optimised": saved > 0,
            "text_preserved": level != "high",
        },
    )
