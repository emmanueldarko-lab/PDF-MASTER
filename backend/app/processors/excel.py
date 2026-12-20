"""PDF to Excel: extract tables with PyMuPDF and write a styled XLSX workbook."""

from __future__ import annotations

import io

from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import open_pdf, parse_bool, single_input
from app.utils.filenames import stem_of

XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

_HEADER_FILL = PatternFill("solid", fgColor="1D4ED8")
_HEADER_FONT = Font(bold=True, color="FFFFFF", name="Calibri", size=11)
_BODY_FONT = Font(name="Calibri", size=11)
_THIN = Side(style="thin", color="D6DEEB")
_BORDER = Border(left=_THIN, right=_THIN, top=_THIN, bottom=_THIN)


def _clean_cell(value: object) -> object:
    if value is None:
        return ""
    if isinstance(value, (int, float, bool)):
        return value
    text = ILLEGAL_CHARACTERS_RE.sub("", str(value)).strip()
    if len(text) > 32767:
        text = text[:32767]
    return text


def _write_table(sheet, rows: list[list[object]], start_row: int, *, heading: str | None = None) -> int:
    """Write a table at start_row and return the next free row."""
    current = start_row
    if heading:
        sheet.cell(row=current, column=1, value=heading).font = Font(bold=True, color="1D4ED8", size=12)
        current += 1
    cleaned = [[_clean_cell(cell) for cell in row] for row in rows]
    cleaned = [row for row in cleaned if any(str(cell).strip() for cell in row)]
    if not cleaned:
        return current
    cols = max(len(row) for row in cleaned)
    header_row = current
    for r, row in enumerate(cleaned):
        for c in range(cols):
            value = row[c] if c < len(row) else ""
            cell = sheet.cell(row=current + r, column=c + 1, value=value)
            cell.font = _HEADER_FONT if r == 0 else _BODY_FONT
            cell.border = _BORDER
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if r == 0:
                cell.fill = _HEADER_FILL
    if sheet.freeze_panes is None:
        # Freeze the first table's header only; later tables on a combined sheet must not move it.
        sheet.freeze_panes = sheet.cell(row=header_row + 1, column=1)
    for c in range(cols):
        longest = 0
        for r in range(len(cleaned)):
            text = str(cleaned[r][c] if c < len(cleaned[r]) else "")
            longest = max(longest, *(len(part) for part in text.split("\n")) if text else (0,))
        sheet.column_dimensions[get_column_letter(c + 1)].width = max(10, min(55, longest + 2))
    return current + len(cleaned)


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    table_mode = str(options.get("table_mode") or "separate").strip().lower()
    if table_mode not in {"separate", "combined"}:
        raise ProcessingError("Invalid table layout. Choose separate or combined.", "invalid_option", 400)
    text_fallback = parse_bool(options.get("text_fallback"), True)

    doc = open_pdf(source.data)
    workbook = Workbook()
    workbook.remove(workbook.active)
    tables_found = 0
    fallback_rows: list[list[str]] = []
    try:
        total = doc.page_count
        combined_sheet = None
        combined_row = 1
        for page_index, page in enumerate(doc, start=1):
            ctx.report(5 + int((page_index - 1) / max(total, 1) * 85), f"Finding tables on page {page_index} of {total}")
            page_tables: list[list[list[object]]] = []
            try:
                finder = page.find_tables()
                for table in finder.tables:
                    rows = table.extract() or []
                    cleaned = [[_clean_cell(cell) for cell in row] for row in rows]
                    cleaned = [row for row in cleaned if any(str(cell).strip() for cell in row)]
                    if not cleaned:
                        continue
                    if len(cleaned) == 1 and max(len(row) for row in cleaned) < 2:
                        continue
                    page_tables.append(cleaned)
            except Exception:
                page_tables = []
            if page_tables:
                for rows in page_tables:
                    tables_found += 1
                    if table_mode == "separate":
                        sheet = workbook.create_sheet(title=f"Table {tables_found}"[:31])
                        _write_table(sheet, rows, 1)
                    else:
                        if combined_sheet is None:
                            combined_sheet = workbook.create_sheet(title="Tables")
                        combined_row = _write_table(
                            combined_sheet, rows, combined_row, heading=f"Page {page_index} — Table {tables_found}"
                        )
                        combined_row += 2
            elif text_fallback:
                lines = [line.strip() for line in page.get_text("text", sort=True).splitlines() if line.strip()]
                for line in lines:
                    fallback_rows.append([f"Page {page_index}", line])
    finally:
        doc.close()

    if tables_found == 0:
        if not text_fallback or not fallback_rows:
            raise ProcessingError(
                "No tables were detected in this PDF. Try enabling the text fallback option.",
                "no_tables",
                422,
            )
        sheet = workbook.create_sheet(title="Page text")
        sheet.append(["Page", "Text"])
        for cell in sheet[1]:
            cell.font = _HEADER_FONT
            cell.fill = _HEADER_FILL
            cell.border = _BORDER
        for row in fallback_rows:
            sheet.append(row)
        sheet.column_dimensions["A"].width = 12
        sheet.column_dimensions["B"].width = 90
        sheet.freeze_panes = "A2"
    elif fallback_rows and text_fallback and table_mode == "separate":
        sheet = workbook.create_sheet(title="Other text")
        sheet.append(["Page", "Text"])
        for cell in sheet[1]:
            cell.font = _HEADER_FONT
            cell.fill = _HEADER_FILL
        for row in fallback_rows:
            sheet.append(row)
        sheet.column_dimensions["A"].width = 12
        sheet.column_dimensions["B"].width = 90
        sheet.freeze_panes = "A2"

    if not workbook.sheetnames:
        raise ProcessingError("No tabular data could be extracted from this PDF.", "no_tables", 422)

    ctx.report(95, "Writing spreadsheet")
    buffer = io.BytesIO()
    workbook.save(buffer)
    stem = stem_of(source.filename, "document")
    return ProcessResult(
        data=buffer.getvalue(),
        filename=f"{stem}.xlsx",
        content_type=XLSX_MIME,
        metadata={
            "pages": source.page_count,
            "tables_found": tables_found,
            "sheets": len(workbook.sheetnames),
            "fallback_used": tables_found == 0,
            "table_mode": table_mode,
        },
    )
