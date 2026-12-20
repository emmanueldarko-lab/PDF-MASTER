"""PDF to Word: editable DOCX rebuilt from PDF content with PyMuPDF and python-docx.

The converter walks every page, recreates ruled tables as real Word tables and turns text blocks into
headings, paragraphs and inline images. It deliberately avoids heavier layout-analysis dependencies
(pdf2docx/OpenCV) so the whole service stays inside the 490 MB deployment footprint.
"""

from __future__ import annotations

import io

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import open_pdf, single_input
from app.utils.filenames import stem_of

DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _build_docx(data: bytes, title: str) -> bytes:
    """Rebuild a DOCX from PyMuPDF blocks, images and ruled tables, preserving reading order and hierarchy."""
    from docx import Document as DocxDocument
    from docx.shared import Inches, Pt

    doc = open_pdf(data)
    try:
        output = DocxDocument()
        output.core_properties.title = title
        output.styles["Normal"].font.name = "Calibri"
        output.styles["Normal"].font.size = Pt(11)
        section = output.sections[0]
        first = doc[0]
        page_width_in = max(5.0, min(11.0, first.rect.width / 72.0))
        section.page_width = Inches(page_width_in)
        section.page_height = Inches(max(6.0, min(14.0, first.rect.height / 72.0)))
        usable_width = page_width_in - 1.5

        for page_index, page in enumerate(doc):
            if page_index:
                output.add_page_break()
            table_rects: list = []
            try:
                finder = page.find_tables()
                for table in finder.tables:
                    rows = table.extract() or []
                    cleaned = [[str(cell or "").strip() for cell in row] for row in rows]
                    cleaned = [row for row in cleaned if any(row)]
                    if len(cleaned) < 2 or max(len(row) for row in cleaned) < 2:
                        continue
                    table_rects.append(table.bbox)
                    cols = max(len(row) for row in cleaned)
                    word_table = output.add_table(rows=len(cleaned), cols=cols)
                    word_table.style = "Table Grid"
                    for r, row in enumerate(cleaned):
                        for c in range(cols):
                            word_table.cell(r, c).text = row[c] if c < len(row) else ""
                    output.add_paragraph("")
            except Exception:  # table detection is best-effort
                table_rects = []

            blocks = page.get_text("dict", sort=True).get("blocks", [])
            for block in blocks:
                bbox = block.get("bbox", (0, 0, 0, 0))
                if any(
                    bbox[0] >= tr[0] - 2 and bbox[1] >= tr[1] - 2 and bbox[2] <= tr[2] + 2 and bbox[3] <= tr[3] + 2
                    for tr in table_rects
                ):
                    continue
                if block.get("type") == 1 and block.get("image"):
                    try:
                        target_width = min(usable_width, max(1.0, (bbox[2] - bbox[0]) / 72.0))
                        output.add_picture(io.BytesIO(block["image"]), width=Inches(target_width))
                    except Exception:
                        continue
                    continue
                lines: list[str] = []
                max_size = 0.0
                is_bold = False
                for line in block.get("lines", []):
                    spans = line.get("spans", [])
                    text = "".join(span.get("text", "") for span in spans).strip()
                    if not text:
                        continue
                    lines.append(text)
                    for span in spans:
                        max_size = max(max_size, float(span.get("size", 0)))
                        is_bold = is_bold or "bold" in str(span.get("font", "")).lower()
                paragraph_text = " ".join(lines).strip()
                if not paragraph_text:
                    continue
                if max_size >= 18:
                    output.add_heading(paragraph_text, level=1)
                elif max_size >= 14:
                    output.add_heading(paragraph_text, level=2)
                else:
                    paragraph = output.add_paragraph()
                    run = paragraph.add_run(paragraph_text)
                    run.bold = is_bold
                    run.font.size = Pt(max(8, min(14, round(max_size or 11))))
        buffer = io.BytesIO()
        output.save(buffer)
        return buffer.getvalue()
    finally:
        doc.close()


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    ctx.report(15, "Analysing PDF layout")
    stem = stem_of(source.filename, "document")
    ctx.report(40, "Rebuilding document with text, tables and images")
    try:
        result = _build_docx(source.data, stem)
    except ProcessingError:
        raise
    except Exception as exc:
        raise ProcessingError(
            "This PDF could not be converted to Word. It may be damaged or use unsupported features.",
            "word_conversion_failed",
            422,
        ) from exc
    ctx.report(95, "Finalising Word document")
    return ProcessResult(
        data=result,
        filename=f"{stem}.docx",
        content_type=DOCX_MIME,
        metadata={"pages": source.page_count, "engine": "pymupdf"},
    )
