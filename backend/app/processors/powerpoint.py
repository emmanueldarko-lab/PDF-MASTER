"""PDF to PowerPoint: render each PDF page into a full-slide PPTX presentation."""

from __future__ import annotations

import io

from pptx import Presentation
from pptx.util import Emu

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import clamp_int, open_pdf, render_pixel_budget, single_input
from app.utils.filenames import stem_of

PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
_EMU_PER_POINT = 12700
_WIDESCREEN = (12192000, 6858000)  # 13.333 x 7.5 in


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    dpi = clamp_int(options.get("dpi"), 150, 96, 200)
    slide_size = str(options.get("slide_size") or "page").strip().lower()
    if slide_size not in {"page", "widescreen"}:
        raise ProcessingError("Invalid slide size. Choose page or widescreen.", "invalid_option", 400)

    doc = open_pdf(source.data)
    try:
        render_pixel_budget(doc, dpi)
        first = doc[0]
        if slide_size == "page":
            slide_w = max(914400, int(first.rect.width * _EMU_PER_POINT))
            slide_h = max(914400, int(first.rect.height * _EMU_PER_POINT))
        else:
            slide_w, slide_h = _WIDESCREEN

        prs = Presentation()
        prs.slide_width = Emu(slide_w)
        prs.slide_height = Emu(slide_h)
        blank_layout = prs.slide_layouts[6]
        total = doc.page_count
        for index, page in enumerate(doc):
            ctx.report(5 + int(index / max(total, 1) * 88), f"Rendering page {index + 1} of {total}")
            pix = page.get_pixmap(dpi=dpi, alpha=False)
            image_bytes = pix.tobytes("png")
            slide = prs.slides.add_slide(blank_layout)
            # Fit the page inside the slide while preserving aspect ratio (letterboxed on widescreen).
            page_ratio = page.rect.width / max(page.rect.height, 1e-6)
            slide_ratio = slide_w / slide_h
            if page_ratio > slide_ratio:
                width = slide_w
                height = int(slide_w / page_ratio)
            else:
                height = slide_h
                width = int(slide_h * page_ratio)
            left = int((slide_w - width) / 2)
            top = int((slide_h - height) / 2)
            slide.shapes.add_picture(io.BytesIO(image_bytes), Emu(left), Emu(top), Emu(width), Emu(height))
        ctx.report(96, "Finalising presentation")
        buffer = io.BytesIO()
        prs.save(buffer)
    finally:
        doc.close()

    stem = stem_of(source.filename, "document")
    return ProcessResult(
        data=buffer.getvalue(),
        filename=f"{stem}.pptx",
        content_type=PPTX_MIME,
        metadata={
            "pages": total,
            "slides": total,
            "dpi": dpi,
            "slide_size": slide_size,
        },
    )
