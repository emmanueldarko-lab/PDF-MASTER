"""End-to-end conversion tests using real sample documents through the HTTP API."""

from __future__ import annotations

import io
import zipfile

import fitz
import pytest
from docx import Document as DocxDocument
from openpyxl import load_workbook
from PIL import Image
from pptx import Presentation
from pypdf import PdfReader
from pypdf.constants import UserAccessPermissions as UAP

from tests.helpers import (
    JPG_MIME,
    PDF_MIME,
    PNG_MIME,
    convert,
    convert_ok,
    download,
    make_appendix_pdf,
    make_compressible_pdf,
    make_image_bytes,
    make_sample_pdf,
    make_scanned_pdf,
    make_two_table_pdf,
)


def _open_pdf(data: bytes) -> fitz.Document:
    return fitz.open(stream=data, filetype="pdf")


# ---------------------------------------------------------------------------
# PDF to Text
# ---------------------------------------------------------------------------


def test_pdf_to_text_txt(client):
    job = convert_ok(client, "pdf_to_text", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"format": "txt"})
    assert job["result_filename"] == "report.txt"
    assert job["result_metadata"]["pages"] == 3
    assert job["result_metadata"]["ocr_pages"] == 0
    assert job["result_metadata"]["words"] > 20

    response = download(client, job)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/plain")
    assert "attachment" in response.headers["content-disposition"]
    assert "report.txt" in response.headers["content-disposition"]
    assert response.headers["x-content-type-options"] == "nosniff"
    text = response.content.decode("utf-8")
    assert "Quarterly Report" in text
    assert "Second page content" in text
    assert "Third page for splitting" in text
    assert "North" in text and "150" in text


def test_pdf_to_text_docx(client):
    job = convert_ok(client, "pdf_to_text", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"format": "docx"})
    assert job["result_filename"] == "report.docx"
    response = download(client, job)
    assert response.status_code == 200
    document = DocxDocument(io.BytesIO(response.content))
    full_text = "\n".join(paragraph.text for paragraph in document.paragraphs)
    assert "Quarterly Report" in full_text
    assert "Second page content" in full_text
    assert "Third page for splitting" in full_text


def test_pdf_to_text_never_ocr_on_image_only_pdf_fails_cleanly(client):
    response = convert(
        client,
        "pdf_to_text",
        [("scan.pdf", make_scanned_pdf(), PDF_MIME)],
        {"format": "txt", "ocr_mode": "never"},
    )
    assert response.status_code == 200
    job = response.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "no_text"
    assert job["download_url"] is None
    assert "No readable text" in job["error_message"]


def test_pdf_to_text_auto_ocr_on_scanned_pdf(client, ocr_ready):
    response = convert(
        client,
        "pdf_to_text",
        [("scan.pdf", make_scanned_pdf(), PDF_MIME)],
        {"format": "txt", "ocr_mode": "auto"},
    )
    assert response.status_code == 200
    job = response.json()
    if not ocr_ready:
        assert job["status"] == "failed"
        assert job["error_code"] == "ocr_unavailable"
        return
    assert job["status"] == "completed", job.get("error_message")
    assert job["result_metadata"]["ocr_pages"] == 1
    text = download(client, job).content.decode("utf-8").upper()
    assert "HELLO" in text or "MASTER" in text or "OCR" in text


# ---------------------------------------------------------------------------
# PDF to Word
# ---------------------------------------------------------------------------


def test_pdf_to_word_preserves_text_tables_and_images(client):
    job = convert_ok(client, "pdf_to_word", [("report.pdf", make_sample_pdf(), PDF_MIME)])
    assert job["result_filename"] == "report.docx"
    assert job["result_metadata"]["pages"] == 3
    response = download(client, job)
    assert response.status_code == 200
    assert "wordprocessingml" in response.headers["content-type"]

    document = DocxDocument(io.BytesIO(response.content))
    full_text = "\n".join(paragraph.text for paragraph in document.paragraphs)
    for table in document.tables:
        for row in table.rows:
            full_text += "\n" + " ".join(cell.text for cell in row.cells)
    assert "Quarterly Report" in full_text
    assert "Second page content" in full_text
    assert "Third page for splitting" in full_text
    assert len(document.tables) >= 1, "table was not preserved"
    table_text = " ".join(cell.text for table in document.tables for row in table.rows for cell in row.cells)
    assert "Region" in table_text and "North" in table_text
    assert len(document.inline_shapes) >= 1, "embedded image was not preserved"


# ---------------------------------------------------------------------------
# PDF to Excel
# ---------------------------------------------------------------------------


def test_pdf_to_excel_extracts_tables(client):
    job = convert_ok(client, "pdf_to_excel", [("report.pdf", make_sample_pdf(), PDF_MIME)])
    assert job["result_filename"] == "report.xlsx"
    assert job["result_metadata"]["tables_found"] >= 1
    assert job["result_metadata"]["sheets"] >= 1

    response = download(client, job)
    assert response.status_code == 200
    workbook = load_workbook(io.BytesIO(response.content), data_only=True)
    assert len(workbook.sheetnames) >= 1
    values: list[str] = []
    for sheet in workbook.worksheets:
        for row in sheet.iter_rows(values_only=True):
            values.extend(str(cell) for cell in row if cell is not None)
    joined = " ".join(values)
    assert "Region" in joined
    assert "North" in joined
    assert "150" in joined


def test_pdf_to_excel_combined_mode(client):
    job = convert_ok(
        client,
        "pdf_to_excel",
        [("report.pdf", make_sample_pdf(), PDF_MIME)],
        {"table_mode": "combined", "text_fallback": True},
    )
    workbook = load_workbook(io.BytesIO(download(client, job).content), data_only=True)
    assert "Tables" in workbook.sheetnames


def test_pdf_to_excel_combined_mode_numbers_each_table(client):
    job = convert_ok(
        client,
        "pdf_to_excel",
        [("two-tables.pdf", make_two_table_pdf(), PDF_MIME)],
        {"table_mode": "combined", "text_fallback": False},
    )
    assert job["result_metadata"]["tables_found"] == 2
    workbook = load_workbook(io.BytesIO(download(client, job).content), data_only=True)
    sheet = workbook["Tables"]
    headings = [
        cell.value
        for row in sheet.iter_rows(min_col=1, max_col=1)
        for cell in row
        if isinstance(cell.value, str) and cell.value.startswith("Page ")
    ]
    # Each table on the page gets its own number instead of repeating the cumulative count.
    assert headings == ["Page 1 — Table 1", "Page 1 — Table 2"]
    # The frozen header stays on the first table (heading row + header row) rather than
    # jumping down to the header of the last table on the sheet.
    assert sheet.freeze_panes == "A3"


def test_pdf_to_excel_without_tables_respects_fallback_setting(client):
    text_only = fitz.open()
    page = text_only.new_page()
    page.insert_text((72, 72), "Just a plain paragraph with no table at all.", fontsize=12)
    pdf = text_only.tobytes()
    text_only.close()

    fallback_job = convert_ok(
        client, "pdf_to_excel", [("plain.pdf", pdf, PDF_MIME)], {"text_fallback": True}
    )
    assert fallback_job["result_metadata"]["tables_found"] == 0
    assert fallback_job["result_metadata"]["fallback_used"] is True
    workbook = load_workbook(io.BytesIO(download(client, fallback_job).content), data_only=True)
    assert "Page text" in workbook.sheetnames

    no_fallback = convert(client, "pdf_to_excel", [("plain.pdf", pdf, PDF_MIME)], {"text_fallback": False})
    assert no_fallback.status_code == 200
    job = no_fallback.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "no_tables"


# ---------------------------------------------------------------------------
# PDF to PowerPoint
# ---------------------------------------------------------------------------


def test_pdf_to_powerpoint_creates_one_slide_per_page(client):
    job = convert_ok(client, "pdf_to_powerpoint", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"dpi": 120})
    assert job["result_filename"] == "report.pptx"
    assert job["result_metadata"]["slides"] == 3
    response = download(client, job)
    assert response.status_code == 200
    assert "presentationml" in response.headers["content-type"]

    prs = Presentation(io.BytesIO(response.content))
    assert len(prs.slides) == 3
    assert prs.slide_width > 0 and prs.slide_height > 0
    # Page-matched slide keeps A4 portrait proportions.
    assert prs.slide_height > prs.slide_width
    for slide in prs.slides:
        pictures = [shape for shape in slide.shapes if shape.shape_type == 13]  # MSO_SHAPE_TYPE.PICTURE
        assert len(pictures) == 1


def test_pdf_to_powerpoint_widescreen(client):
    job = convert_ok(
        client, "pdf_to_powerpoint", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"slide_size": "widescreen"}
    )
    prs = Presentation(io.BytesIO(download(client, job).content))
    assert prs.slide_width > prs.slide_height
    assert len(prs.slides) == 3


# ---------------------------------------------------------------------------
# PDF to Images
# ---------------------------------------------------------------------------


def test_pdf_to_images_png_zip(client):
    job = convert_ok(client, "pdf_to_images", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"format": "png", "dpi": 96})
    assert job["result_filename"] == "report_images.zip"
    response = download(client, job)
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        names = archive.namelist()
        assert names == ["report_page_001.png", "report_page_002.png", "report_page_003.png"]
        first = Image.open(io.BytesIO(archive.read(names[0])))
        assert first.format == "PNG"
        assert first.width > 500 and first.height > 700


def test_pdf_to_images_jpg_with_quality(client):
    job = convert_ok(
        client,
        "pdf_to_images",
        [("report.pdf", make_sample_pdf(), PDF_MIME)],
        {"format": "jpg", "dpi": 72, "quality": 70},
    )
    assert job["result_metadata"]["format"] == "JPG"
    assert job["result_metadata"]["quality"] == 70
    with zipfile.ZipFile(io.BytesIO(download(client, job).content)) as archive:
        names = archive.namelist()
        assert len(names) == 3
        assert all(name.endswith(".jpg") for name in names)
        image = Image.open(io.BytesIO(archive.read(names[0])))
        assert image.format == "JPEG"


# ---------------------------------------------------------------------------
# Images to PDF
# ---------------------------------------------------------------------------


def test_images_to_pdf_preserves_order_and_page_count(client):
    red = make_image_bytes("PNG", (220, 40, 40))
    green = make_image_bytes("PNG", (40, 180, 60))
    job = convert_ok(
        client,
        "image_to_pdf",
        [("green.png", green, PNG_MIME), ("red.png", red, PNG_MIME)],
        {"page_size": "fit", "margin": 0, "orientation": "auto"},
    )
    assert job["result_filename"] == "green_images.pdf"
    assert job["result_metadata"]["pages"] == 2
    response = download(client, job)
    assert response.status_code == 200
    assert response.content.startswith(b"%PDF-")
    doc = _open_pdf(response.content)
    try:
        assert doc.page_count == 2
        first_pixel = doc[0].get_pixmap(dpi=36).pixel(6, 6)
        second_pixel = doc[1].get_pixmap(dpi=36).pixel(6, 6)
        assert first_pixel[1] > first_pixel[0], f"first page should be green, got {first_pixel}"
        assert second_pixel[0] > second_pixel[1], f"second page should be red, got {second_pixel}"
    finally:
        doc.close()


def test_images_to_pdf_a4_and_mixed_formats(client):
    png = make_image_bytes("PNG", (30, 80, 200), (400, 300))
    jpg = make_image_bytes("JPEG", (250, 180, 20), (300, 420))
    job = convert_ok(
        client,
        "image_to_pdf",
        [("one.png", png, PNG_MIME), ("two.jpg", jpg, JPG_MIME)],
        {"page_size": "a4", "orientation": "portrait", "margin": 18},
    )
    doc = _open_pdf(download(client, job).content)
    try:
        assert doc.page_count == 2
        for page in doc:
            assert round(page.rect.width) == 595
            assert round(page.rect.height) == 842
    finally:
        doc.close()


def test_image_to_pdf_rejects_unsupported_image(client):
    gif = io.BytesIO()
    Image.new("RGB", (40, 40), (10, 10, 10)).save(gif, format="GIF")
    response = convert(client, "image_to_pdf", [("anim.gif", gif.getvalue(), "image/gif")])
    assert response.status_code == 400
    assert "JPG" in response.json()["detail"] or "PNG" in response.json()["detail"]


# ---------------------------------------------------------------------------
# Merge PDF
# ---------------------------------------------------------------------------


def test_merge_pdf_combines_in_order(client):
    job = convert_ok(
        client,
        "merge_pdf",
        [
            ("report.pdf", make_sample_pdf(), PDF_MIME),
            ("appendix.pdf", make_appendix_pdf(), PDF_MIME),
        ],
    )
    assert job["result_filename"] == "merged.pdf"
    assert job["result_metadata"]["files_merged"] == 2
    assert job["result_metadata"]["pages"] == 4
    doc = _open_pdf(download(client, job).content)
    try:
        assert doc.page_count == 4
        assert "Quarterly Report" in doc[0].get_text()
        assert "Third page for splitting" in doc[2].get_text()
        assert "Appendix A" in doc[3].get_text()
    finally:
        doc.close()


def test_merge_pdf_requires_two_files(client):
    response = convert(client, "merge_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)])
    assert response.status_code == 400
    assert "at least two" in response.json()["detail"].lower()


# ---------------------------------------------------------------------------
# Split PDF
# ---------------------------------------------------------------------------


def test_split_pdf_all_pages(client):
    job = convert_ok(client, "split_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"mode": "all"})
    assert job["result_filename"] == "report_split.zip"
    assert job["result_metadata"]["output_files"] == 3
    with zipfile.ZipFile(io.BytesIO(download(client, job).content)) as archive:
        names = sorted(archive.namelist())
        assert names == ["report_page_001.pdf", "report_page_002.pdf", "report_page_003.pdf"]
        for name in names:
            reader = PdfReader(io.BytesIO(archive.read(name)))
            assert len(reader.pages) == 1


def test_split_pdf_custom_ranges(client):
    job = convert_ok(
        client, "split_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"mode": "ranges", "ranges": "1-2, 3"}
    )
    assert job["result_metadata"]["output_files"] == 2
    assert job["result_metadata"]["ranges"] == ["1-2", "3"]
    with zipfile.ZipFile(io.BytesIO(download(client, job).content)) as archive:
        names = sorted(archive.namelist())
        assert names == ["report_page_3.pdf", "report_pages_1-2.pdf"]
        first = PdfReader(io.BytesIO(archive.read("report_pages_1-2.pdf")))
        second = PdfReader(io.BytesIO(archive.read("report_page_3.pdf")))
        assert len(first.pages) == 2
        assert len(second.pages) == 1
        assert "Quarterly Report" in first.pages[0].extract_text()
        assert "Third page for splitting" in second.pages[0].extract_text()


@pytest.mark.parametrize("ranges", ["0-2", "2-5", "3-1", "abc", "1-2, 2-3", ""])
def test_split_pdf_invalid_ranges_fail_job(client, ranges):
    response = convert(
        client, "split_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"mode": "ranges", "ranges": ranges}
    )
    assert response.status_code == 200
    job = response.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "invalid_page_range"


# ---------------------------------------------------------------------------
# Compress PDF
# ---------------------------------------------------------------------------


def test_compress_pdf_all_levels(client):
    pdf = make_compressible_pdf()
    assert len(pdf) > 50_000, "fixture should be large enough to compress"
    sizes = {}
    for level in ["low", "medium", "high"]:
        job = convert_ok(client, "compress_pdf", [("big.pdf", pdf, PDF_MIME)], {"level": level})
        meta = job["result_metadata"]
        assert job["result_filename"] == "big_compressed.pdf"
        assert meta["level"] == level
        assert meta["input_size"] == len(pdf)
        assert meta["output_size"] <= meta["input_size"]
        assert meta["savings_bytes"] == meta["input_size"] - meta["output_size"]
        sizes[level] = meta["output_size"]
        response = download(client, job)
        assert response.status_code == 200
        assert response.content.startswith(b"%PDF-")
        doc = _open_pdf(response.content)
        try:
            assert doc.page_count == 2
        finally:
            doc.close()
        if level == "high":
            assert meta["text_preserved"] is False
        else:
            assert meta["text_preserved"] is True
    # Strong compression should not be larger than light compression on this image-heavy fixture.
    assert sizes["high"] <= sizes["low"]


def test_compress_pdf_text_document_stays_valid(client):
    job = convert_ok(client, "compress_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"level": "medium"})
    doc = _open_pdf(download(client, job).content)
    try:
        assert doc.page_count == 3
        assert "Quarterly Report" in doc[0].get_text()
    finally:
        doc.close()


# ---------------------------------------------------------------------------
# Rotate PDF
# ---------------------------------------------------------------------------


def test_rotate_pdf_all_pages(client):
    job = convert_ok(client, "rotate_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"angle": 90, "pages": "all"})
    assert job["result_filename"] == "report_rotated.pdf"
    assert job["result_metadata"]["pages_rotated"] == 3
    reader = PdfReader(io.BytesIO(download(client, job).content))
    assert [page.rotation for page in reader.pages] == [90, 90, 90]
    assert "Quarterly Report" in reader.pages[0].extract_text()


def test_rotate_pdf_selected_pages(client):
    job = convert_ok(
        client,
        "rotate_pdf",
        [("report.pdf", make_sample_pdf(), PDF_MIME)],
        {"angle": 180, "pages": "1, 3"},
    )
    assert job["result_metadata"]["pages_rotated"] == 2
    assert job["result_metadata"]["page_numbers"] == [1, 3]
    reader = PdfReader(io.BytesIO(download(client, job).content))
    assert [page.rotation for page in reader.pages] == [180, 0, 180]


def test_rotate_pdf_custom_selection_from_web_ui(client):
    """The browser sends {"pages": "custom", "page_range": "..."} for a partial rotation."""
    job = convert_ok(
        client,
        "rotate-pdf",
        [("report.pdf", make_sample_pdf(), PDF_MIME)],
        {"angle": "90", "pages": "custom", "page_range": "2-3"},
    )
    assert job["result_metadata"]["pages_rotated"] == 2
    assert job["result_metadata"]["page_numbers"] == [2, 3]
    reader = PdfReader(io.BytesIO(download(client, job).content))
    assert [page.rotation for page in reader.pages] == [0, 90, 90]

    missing_range = convert(
        client,
        "rotate-pdf",
        [("report.pdf", make_sample_pdf(), PDF_MIME)],
        {"angle": "90", "pages": "custom", "page_range": ""},
    )
    assert missing_range.status_code == 200 and missing_range.json()["status"] == "failed"
    assert missing_range.json()["error_code"] == "invalid_page_range"


def test_rotate_pdf_invalid_angle_and_pages(client):
    bad_angle = convert(client, "rotate_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"angle": 45})
    assert bad_angle.status_code == 200 and bad_angle.json()["status"] == "failed"
    assert bad_angle.json()["error_code"] == "invalid_option"

    bad_pages = convert(
        client, "rotate_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"angle": 90, "pages": "9-12"}
    )
    assert bad_pages.status_code == 200 and bad_pages.json()["status"] == "failed"
    assert bad_pages.json()["error_code"] == "invalid_page_range"


# ---------------------------------------------------------------------------
# OCR PDF
# ---------------------------------------------------------------------------


def _ocr_required(ocr_ready: bool) -> None:
    if not ocr_ready:
        pytest.skip("Tesseract OCR binary is not installed on this machine")


def test_ocr_pdf_txt(client, ocr_ready):
    _ocr_required(ocr_ready)
    job = convert_ok(
        client, "ocr_pdf", [("scan.pdf", make_scanned_pdf(), PDF_MIME)], {"output": "txt", "dpi": 200, "lang": "eng"}
    )
    assert job["result_filename"] == "scan_ocr.txt"
    assert job["result_metadata"]["searchable"] is False
    text = download(client, job).content.decode("utf-8").upper()
    assert "HELLO" in text
    assert "MASTER" in text
    assert "2026" in text


def test_ocr_pdf_searchable_pdf(client, ocr_ready):
    _ocr_required(ocr_ready)
    job = convert_ok(
        client,
        "ocr_pdf",
        [("scan.pdf", make_scanned_pdf(), PDF_MIME)],
        {"output": "searchable_pdf", "dpi": 200},
    )
    assert job["result_filename"] == "scan_searchable.pdf"
    assert job["result_metadata"]["searchable"] is True
    response = download(client, job)
    assert response.content.startswith(b"%PDF-")
    doc = _open_pdf(response.content)
    try:
        assert doc.page_count == 1
        extracted = doc[0].get_text().upper()
        assert "HELLO" in extracted or "MASTER" in extracted
    finally:
        doc.close()


def test_ocr_pdf_both_outputs_in_zip(client, ocr_ready):
    _ocr_required(ocr_ready)
    job = convert_ok(
        client,
        "ocr_pdf",
        [("scan.pdf", make_scanned_pdf(), PDF_MIME)],
        {"output": "both", "dpi": 200},
    )
    assert job["result_filename"] == "scan_ocr.zip"
    with zipfile.ZipFile(io.BytesIO(download(client, job).content)) as archive:
        names = sorted(archive.namelist())
        assert names == ["scan_ocr.txt", "scan_searchable.pdf"]
        assert "HELLO" in archive.read("scan_ocr.txt").decode("utf-8").upper()
        assert archive.read("scan_searchable.pdf").startswith(b"%PDF-")


def test_ocr_pdf_invalid_language_is_rejected(client):
    response = convert(client, "ocr_pdf", [("scan.pdf", make_scanned_pdf(), PDF_MIME)], {"lang": "english!"})
    assert response.status_code == 200
    job = response.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "invalid_language"


# ---------------------------------------------------------------------------
# Protect / Unlock PDF
# ---------------------------------------------------------------------------


def _protect(client, pdf: bytes, password: str = "Secret123!", **options) -> dict:
    opts = {"mode": "protect", "password": password, **options}
    return convert_ok(client, "protect_pdf", [("report.pdf", pdf, PDF_MIME)], opts)


def test_protect_pdf_encrypts_and_enforces_password(client):
    job = _protect(client, make_sample_pdf(), "Secret123!", allow_printing=False, allow_copying=False)
    assert job["result_filename"] == "report_protected.pdf"
    meta = job["result_metadata"]
    assert meta["mode"] == "protect"
    assert meta["encryption"] == "AES-256"
    assert meta["allow_printing"] is False
    assert meta["allow_copying"] is False

    data = download(client, job).content
    assert data.startswith(b"%PDF-")
    reader = PdfReader(io.BytesIO(data))
    assert reader.is_encrypted is True
    assert not reader.decrypt("WrongPassword")
    assert reader.decrypt("Secret123!")
    assert "Quarterly Report" in reader.pages[0].extract_text()
    assert len(reader.pages) == 3
    permissions = reader.user_access_permissions
    assert permissions is not None
    assert not (permissions & UAP.PRINT), "printing should be blocked"
    assert not (permissions & UAP.EXTRACT_TEXT_AND_GRAPHICS), "copying should be blocked"


def test_protect_pdf_allows_printing_and_copying_by_default(client):
    job = _protect(client, make_sample_pdf(), "Secret123!")
    data = download(client, job).content
    reader = PdfReader(io.BytesIO(data))
    assert reader.decrypt("Secret123!")
    permissions = reader.user_access_permissions
    assert permissions is not None
    assert permissions & UAP.PRINT
    assert permissions & UAP.EXTRACT_TEXT_AND_GRAPHICS


def test_unlock_pdf_with_correct_password(client):
    protected = download(client, _protect(client, make_sample_pdf(), "Secret123!")).content
    job = convert_ok(
        client, "protect_pdf", [("report_protected.pdf", protected, PDF_MIME)], {"mode": "unlock", "password": "Secret123!"}
    )
    assert job["result_filename"] == "report_protected_unlocked.pdf"
    assert job["result_metadata"]["mode"] == "unlock"
    data = download(client, job).content
    reader = PdfReader(io.BytesIO(data))
    assert reader.is_encrypted is False
    assert len(reader.pages) == 3
    assert "Quarterly Report" in reader.pages[0].extract_text()


def test_unlock_pdf_wrong_password_fails(client):
    protected = download(client, _protect(client, make_sample_pdf(), "Secret123!")).content
    response = convert(
        client, "protect_pdf", [("protected.pdf", protected, PDF_MIME)], {"mode": "unlock", "password": "NotThePassword"}
    )
    assert response.status_code == 200
    job = response.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "incorrect_password"
    assert "Incorrect password" in job["error_message"]


def test_unlock_unprotected_pdf_fails(client):
    response = convert(
        client, "protect_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"mode": "unlock", "password": "anything"}
    )
    job = response.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "not_encrypted"


def test_protect_already_protected_pdf_fails(client):
    protected = download(client, _protect(client, make_sample_pdf(), "Secret123!")).content
    response = convert(
        client, "protect_pdf", [("protected.pdf", protected, PDF_MIME)], {"mode": "protect", "password": "Another123!"}
    )
    job = response.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "already_encrypted"


def test_protect_requires_password(client):
    response = convert(
        client, "protect_pdf", [("report.pdf", make_sample_pdf(), PDF_MIME)], {"mode": "protect", "password": ""}
    )
    job = response.json()
    assert job["status"] == "failed"
    assert job["error_code"] == "missing_password"


def test_protected_pdf_is_rejected_by_other_tools(client):
    protected = download(client, _protect(client, make_sample_pdf(), "Secret123!")).content
    response = convert(client, "pdf_to_text", [("protected.pdf", protected, PDF_MIME)], {"format": "txt"})
    assert response.status_code == 400
    assert "password protected" in response.json()["detail"].lower()
