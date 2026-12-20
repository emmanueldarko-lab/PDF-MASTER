"""Images to PDF: combine ordered JPG/PNG images into a single PDF using ReportLab."""

from __future__ import annotations

import io

from PIL import Image, ImageOps
from reportlab.lib.pagesizes import A4, letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import clamp_int, single_input
from app.utils.filenames import stem_of

PAGE_SIZES = {"a4": A4, "letter": letter}
_ORIENTATIONS = {"auto", "portrait", "landscape"}


def _normalise_image(data: bytes) -> tuple[io.BytesIO, int, int]:
    """Flatten transparency onto white and normalise EXIF orientation for PDF embedding."""
    try:
        with Image.open(io.BytesIO(data)) as img:
            img = ImageOps.exif_transpose(img)
            width, height = img.size
            if img.mode in {"RGBA", "LA"} or (img.mode == "P" and "transparency" in img.info):
                rgba = img.convert("RGBA")
                background = Image.new("RGB", rgba.size, (255, 255, 255))
                background.paste(rgba, mask=rgba.split()[-1])
                rgb = background
            else:
                rgb = img.convert("RGB")
            buffer = io.BytesIO()
            rgb.save(buffer, format="PNG", optimize=True)
            buffer.seek(0)
            return buffer, width, height
    except Exception as exc:
        raise ProcessingError("One of the images could not be read.", "invalid_image", 400) from exc


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    if not files:
        raise ProcessingError("Select at least one image to continue.", "missing_file", 400)
    page_size = str(options.get("page_size") or "a4").strip().lower()
    if page_size not in {"fit", "a4", "letter"}:
        raise ProcessingError("Invalid page size. Choose Fit, A4 or Letter.", "invalid_option", 400)
    orientation = str(options.get("orientation") or "auto").strip().lower()
    if orientation not in _ORIENTATIONS:
        raise ProcessingError("Invalid orientation. Choose auto, portrait or landscape.", "invalid_option", 400)
    margin = clamp_int(options.get("margin"), 0, 0, 72)

    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pageCompression=1)
    total = len(files)
    for index, item in enumerate(files, start=1):
        ctx.report(5 + int((index - 1) / max(total, 1) * 88), f"Adding image {index} of {total}")
        image_reader_data, width, height = _normalise_image(item.data)
        reader = ImageReader(image_reader_data)
        if page_size == "fit":
            # Page follows the image; scale down very large images to keep page sizes sensible.
            scale = min(1.0, 1440.0 / max(width, height))
            content_w, content_h = width * scale, height * scale
            page_w = content_w + 2 * margin
            page_h = content_h + 2 * margin
            if orientation == "landscape" and page_h > page_w:
                page_w, page_h = page_h, page_w
            elif orientation == "portrait" and page_w > page_h:
                page_w, page_h = page_h, page_w
            pdf.setPageSize((page_w, page_h))
            draw_w, draw_h = content_w, content_h
            x = (page_w - draw_w) / 2
            y = (page_h - draw_h) / 2
        else:
            base_w, base_h = PAGE_SIZES[page_size]
            landscape = (
                orientation == "landscape"
                or (orientation == "auto" and width > height)
            )
            page_w, page_h = (base_h, base_w) if landscape else (base_w, base_h)
            pdf.setPageSize((page_w, page_h))
            box_w = page_w - 2 * margin
            box_h = page_h - 2 * margin
            if box_w <= 0 or box_h <= 0:
                raise ProcessingError("The margin is too large for the selected page size.", "invalid_option", 400)
            ratio = min(box_w / width, box_h / height)
            draw_w, draw_h = width * ratio, height * ratio
            x = (page_w - draw_w) / 2
            y = (page_h - draw_h) / 2
        pdf.drawImage(reader, x, y, width=draw_w, height=draw_h, preserveAspectRatio=True, mask="auto")
        pdf.showPage()
    pdf.save()

    first_stem = stem_of(files[0].filename, "image")
    filename = f"{first_stem}.pdf" if len(files) == 1 else f"{first_stem}_images.pdf"
    return ProcessResult(
        data=buffer.getvalue(),
        filename=filename,
        content_type="application/pdf",
        metadata={
            "pages": len(files),
            "images": len(files),
            "page_size": page_size,
            "orientation": orientation,
            "margin": margin,
        },
    )
