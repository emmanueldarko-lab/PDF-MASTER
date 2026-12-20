"""PDF rotation: rotate all pages or a custom page selection with pypdf."""

from __future__ import annotations

import io

from pypdf import PdfWriter

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import clamp_int, parse_page_selection, pdf_reader, single_input
from app.utils.filenames import stem_of

PDF_MIME = "application/pdf"


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    angle = clamp_int(options.get("angle"), 90, -270, 270)
    if angle not in {90, 180, 270, -90, -180, -270}:
        raise ProcessingError("Rotation angle must be 90, 180 or 270 degrees.", "invalid_option", 400)
    angle = angle % 360

    reader = pdf_reader(source.data)
    total = len(reader.pages)
    if total < 1:
        raise ProcessingError("The PDF contains no pages.", "empty_pdf", 400)
    # The web UI sends {"pages": "custom", "page_range": "1-3, 5"}; API callers may also send
    # {"pages": "1-3, 5"} directly. Accept both forms.
    pages_option = str(options.get("pages") if options.get("pages") is not None else "all").strip().lower()
    if pages_option in {"", "all"}:
        selected = set(range(total))
    elif pages_option == "custom":
        selected = set(parse_page_selection(options.get("page_range"), total, empty_means_all=False))
    else:
        selected = set(parse_page_selection(pages_option, total, empty_means_all=False))

    writer = PdfWriter()
    for index, page in enumerate(reader.pages):
        if index in selected:
            page.rotate(angle)
        writer.add_page(page)
    ctx.report(90, "Saving rotated PDF")
    buffer = io.BytesIO()
    writer.write(buffer)
    stem = stem_of(source.filename, "document")
    return ProcessResult(
        data=buffer.getvalue(),
        filename=f"{stem}_rotated.pdf",
        content_type=PDF_MIME,
        metadata={
            "pages": total,
            "pages_rotated": len(selected),
            "angle": angle,
            "page_numbers": sorted(index + 1 for index in selected),
        },
    )
