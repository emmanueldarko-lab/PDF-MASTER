"""Tool registry, input validation and processor dispatch."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from app.core.config import Settings
from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.utils.file_inspection import (
    FileValidationError,
    inspect_image,
    inspect_pdf,
)


@dataclass(frozen=True)
class ToolSpec:
    slug: str
    name: str
    accept: str  # "pdf" or "image"
    multiple: bool
    min_files: int
    max_files: int
    allow_encrypted: bool
    handler: Callable[[list[InputFile], dict, ProcessContext], ProcessResult]


def _load_handlers() -> dict[str, Callable[[list[InputFile], dict, ProcessContext], ProcessResult]]:
    from app.processors import compress, excel, image_to_pdf, images, merge_split, ocr, powerpoint, rotate, security, text, word

    return {
        "pdf_to_text": text.process,
        "pdf_to_word": word.process,
        "pdf_to_excel": excel.process,
        "pdf_to_powerpoint": powerpoint.process,
        "pdf_to_images": images.process,
        "image_to_pdf": image_to_pdf.process,
        "merge_pdf": merge_split.merge,
        "split_pdf": merge_split.split,
        "compress_pdf": compress.process,
        "rotate_pdf": rotate.process,
        "ocr_pdf": ocr.process,
        "protect_pdf": security.process,
    }


_DEFINITIONS: list[tuple[str, str, str, bool, int, int, bool]] = [
    ("pdf_to_text", "PDF to Text", "pdf", False, 1, 1, False),
    ("pdf_to_word", "PDF to Word", "pdf", False, 1, 1, False),
    ("pdf_to_excel", "PDF to Excel", "pdf", False, 1, 1, False),
    ("pdf_to_powerpoint", "PDF to PowerPoint", "pdf", False, 1, 1, False),
    ("pdf_to_images", "PDF to Images", "pdf", False, 1, 1, False),
    ("image_to_pdf", "Images to PDF", "image", True, 1, 50, False),
    ("merge_pdf", "Merge PDF", "pdf", True, 2, 50, False),
    ("split_pdf", "Split PDF", "pdf", False, 1, 1, False),
    ("compress_pdf", "Compress PDF", "pdf", False, 1, 1, False),
    ("rotate_pdf", "Rotate PDF", "pdf", False, 1, 1, False),
    ("ocr_pdf", "OCR PDF", "pdf", False, 1, 1, False),
    ("protect_pdf", "Protect PDF", "pdf", False, 1, 1, True),
]

_handlers = _load_handlers()
TOOLS: dict[str, ToolSpec] = {
    slug: ToolSpec(slug, name, accept, multiple, min_files, max_files, allow_encrypted, _handlers[slug])
    for slug, name, accept, multiple, min_files, max_files, allow_encrypted in _DEFINITIONS
}

TOOL_METADATA: list[dict] = [
    {
        "slug": "pdf_to_word",
        "name": "PDF to Word",
        "short": "Convert PDFs into editable DOCX documents with layout, tables and images preserved.",
        "category": "Convert from PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": True,
    },
    {
        "slug": "pdf_to_excel",
        "name": "PDF to Excel",
        "short": "Pull tables out of PDFs and into clean, editable XLSX spreadsheets.",
        "category": "Convert from PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": True,
    },
    {
        "slug": "pdf_to_powerpoint",
        "name": "PDF to PowerPoint",
        "short": "Turn every PDF page into a crisp, presentation-ready PPTX slide.",
        "category": "Convert from PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": True,
    },
    {
        "slug": "pdf_to_text",
        "name": "PDF to Text",
        "short": "Extract clean, editable text as TXT or DOCX, with optional OCR.",
        "category": "Convert from PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": False,
    },
    {
        "slug": "pdf_to_images",
        "name": "PDF to Images",
        "short": "Export PDF pages as high-quality PNG or JPG images in a ZIP archive.",
        "category": "Convert from PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": True,
    },
    {
        "slug": "image_to_pdf",
        "name": "Images to PDF",
        "short": "Combine JPG and PNG images into a single, perfectly sized PDF.",
        "category": "Convert to PDF",
        "accept": "image",
        "multiple": True,
        "popular": True,
    },
    {
        "slug": "ocr_pdf",
        "name": "OCR PDF",
        "short": "Make scanned PDFs searchable and extract their text using Tesseract OCR.",
        "category": "Convert from PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": True,
    },
    {
        "slug": "compress_pdf",
        "name": "Compress PDF",
        "short": "Shrink large PDFs with three compression levels while keeping them readable.",
        "category": "Organize PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": True,
    },
    {
        "slug": "merge_pdf",
        "name": "Merge PDF",
        "short": "Combine several PDFs into one document in exactly the order you choose.",
        "category": "Organize PDF",
        "accept": "pdf",
        "multiple": True,
        "popular": True,
    },
    {
        "slug": "split_pdf",
        "name": "Split PDF",
        "short": "Extract every page or custom page ranges into separate PDF files.",
        "category": "Organize PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": False,
    },
    {
        "slug": "rotate_pdf",
        "name": "Rotate PDF",
        "short": "Rotate all pages or selected pages by 90, 180 or 270 degrees.",
        "category": "Organize PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": False,
    },
    {
        "slug": "protect_pdf",
        "name": "Protect PDF",
        "short": "Add AES-256 password protection or unlock a PDF you are authorized to modify.",
        "category": "Secure PDF",
        "accept": "pdf",
        "multiple": False,
        "popular": False,
    },
]


def normalize_tool_slug(slug: str) -> str:
    """Accept both URL-style (``pdf-to-word``) and canonical (``pdf_to_word``) slugs."""
    return (slug or "").strip().lower().replace("-", "_")


def get_tool(slug: str) -> ToolSpec:
    spec = TOOLS.get(normalize_tool_slug(slug))
    if not spec:
        raise ProcessingError(f"Unknown tool '{slug}'.", "unknown_tool", 404)
    return spec


def validate_and_build_inputs(
    spec: ToolSpec,
    raw_files: list[tuple[str, bytes, str]],
    settings: Settings,
) -> tuple[list[InputFile], int]:
    """Validate file contents, counts, sizes and page limits. Returns inputs and total page count."""
    max_files = min(spec.max_files, settings.max_files_per_job)
    if len(raw_files) < spec.min_files:
        if spec.min_files == 2:
            raise ProcessingError("Select at least two files to continue.", "too_few_files", 400)
        raise ProcessingError("Select a file to continue.", "missing_file", 400)
    if len(raw_files) > max_files:
        raise ProcessingError(f"Too many files. The maximum for this tool is {max_files}.", "too_many_files", 400)

    inputs: list[InputFile] = []
    total_pages = 0
    # Check each file's own size first so the error names the offending file.
    for filename, data, _content_type in raw_files:
        if not data:
            raise ProcessingError("One of the uploaded files is empty.", "empty_file", 400)
        if len(data) > settings.max_upload_bytes:
            raise ProcessingError(
                f"'{filename}' exceeds the {settings.max_upload_mb} MB per-file limit.",
                "file_too_large",
                413,
            )
    total_bytes = sum(len(data) for _, data, _ in raw_files)
    if total_bytes > settings.max_total_upload_bytes:
        raise ProcessingError(
            f"The combined upload exceeds the {settings.max_total_upload_mb} MB job limit.",
            "total_size_exceeded",
            413,
        )

    for filename, data, content_type in raw_files:
        try:
            if spec.accept == "pdf":
                info = inspect_pdf(data, allow_encrypted=spec.allow_encrypted)
                pages = info.page_count
                if not info.encrypted:
                    total_pages += pages
                    if total_pages > settings.max_pages_per_document:
                        raise ProcessingError(
                            f"This job exceeds the {settings.max_pages_per_document}-page limit.",
                            "too_many_pages",
                            413,
                        )
                inputs.append(
                    InputFile(filename=filename, data=data, content_type="application/pdf", page_count=pages)
                )
            else:
                info = inspect_image(data)
                actual_type = "image/jpeg" if info.format == "JPEG" else "image/png"
                inputs.append(InputFile(filename=filename, data=data, content_type=actual_type))
        except FileValidationError as exc:
            raise ProcessingError(f"{filename}: {exc.message}", exc.code, 400) from exc
    return inputs, total_pages
