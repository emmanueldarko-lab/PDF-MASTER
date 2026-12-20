"""Merge PDF and Split PDF operations backed by pypdf."""

from __future__ import annotations

import io

from pypdf import PdfReader, PdfWriter

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import open_pdf, parse_page_groups, pdf_reader, single_input
from app.utils.filenames import build_zip, stem_of

PDF_MIME = "application/pdf"


def merge(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    if len(files) < 2:
        raise ProcessingError("Select at least two PDF files to merge.", "too_few_files", 400)
    writer = PdfWriter()
    total_pages = 0
    total = len(files)
    for index, item in enumerate(files, start=1):
        ctx.report(5 + int((index - 1) / max(total, 1) * 88), f"Adding {item.filename} ({index} of {total})")
        reader = pdf_reader(item.data)
        if not reader.pages:
            raise ProcessingError(f"'{item.filename}' contains no pages.", "empty_pdf", 400)
        for page in reader.pages:
            writer.add_page(page)
            total_pages += 1
    ctx.report(95, "Writing merged PDF")
    buffer = io.BytesIO()
    writer.write(buffer)
    return ProcessResult(
        data=buffer.getvalue(),
        filename="merged.pdf",
        content_type=PDF_MIME,
        metadata={
            "files_merged": len(files),
            "pages": total_pages,
            "source_files": [item.filename for item in files],
        },
    )


def split(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    mode = str(options.get("mode") or "all").strip().lower()
    if mode in {"each", "every", "single"}:
        mode = "all"
    if mode not in {"all", "ranges"}:
        raise ProcessingError("Invalid split mode. Choose all pages or custom ranges.", "invalid_option", 400)

    reader = pdf_reader(source.data)
    total_pages = len(reader.pages)
    if total_pages < 1:
        raise ProcessingError("The PDF contains no pages.", "empty_pdf", 400)
    stem = stem_of(source.filename, "document")
    entries: list[tuple[str, bytes]] = []

    if mode == "all":
        groups = [(str(index + 1), [index]) for index in range(total_pages)]
    else:
        groups = parse_page_groups(options.get("ranges"), total_pages, empty_means_all=False)

    for group_index, (label, pages) in enumerate(groups, start=1):
        ctx.report(5 + int(group_index / max(len(groups), 1) * 88), f"Creating document {group_index} of {len(groups)}")
        writer = PdfWriter()
        for page_index in pages:
            writer.add_page(reader.pages[page_index])
        buffer = io.BytesIO()
        writer.write(buffer)
        if mode == "all":
            name = f"{stem}_page_{int(label):03d}.pdf"
        elif len(pages) == 1:
            name = f"{stem}_page_{label}.pdf"
        else:
            name = f"{stem}_pages_{label}.pdf"
        entries.append((name, buffer.getvalue()))

    ctx.report(96, "Packaging split PDFs")
    archive = build_zip(entries)
    return ProcessResult(
        data=archive,
        filename=f"{stem}_split.zip",
        content_type="application/zip",
        metadata={
            "mode": mode,
            "source_pages": total_pages,
            "output_files": len(entries),
            "ranges": [label for label, _pages in groups],
        },
    )
