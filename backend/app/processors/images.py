"""PDF to Images: export every page as PNG or JPG and package the result as a ZIP."""

from __future__ import annotations

import io

from PIL import Image

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import clamp_int, open_pdf, render_pixel_budget, single_input
from app.utils.filenames import build_zip, stem_of


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    fmt = str(options.get("format") or "png").strip().lower()
    if fmt in {"jpeg", "jpg"}:
        fmt = "jpg"
    if fmt not in {"png", "jpg"}:
        raise ProcessingError("Unsupported image format. Choose PNG or JPG.", "invalid_option", 400)
    dpi = clamp_int(options.get("dpi"), 150, 72, 300)
    quality = clamp_int(options.get("quality"), 85, 40, 95)

    doc = open_pdf(source.data)
    entries: list[tuple[str, bytes]] = []
    try:
        render_pixel_budget(doc, dpi)
        stem = stem_of(source.filename, "document")
        total = doc.page_count
        for index, page in enumerate(doc, start=1):
            ctx.report(5 + int((index - 1) / max(total, 1) * 88), f"Rendering page {index} of {total}")
            pix = page.get_pixmap(dpi=dpi, alpha=False)
            if fmt == "png":
                payload = pix.tobytes("png")
            else:
                image = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
                buffer = io.BytesIO()
                image.save(buffer, format="JPEG", quality=quality, optimize=True, progressive=True)
                payload = buffer.getvalue()
            entries.append((f"{stem}_page_{index:03d}.{fmt}", payload))
    finally:
        doc.close()

    ctx.report(96, "Packaging images")
    archive = build_zip(entries)
    return ProcessResult(
        data=archive,
        filename=f"{stem}_images.zip",
        content_type="application/zip",
        metadata={
            "pages": len(entries),
            "images": len(entries),
            "format": fmt.upper(),
            "dpi": dpi,
            "quality": quality if fmt == "jpg" else None,
        },
    )
