"""Test helpers: realistic sample PDFs, images and API convenience wrappers."""

from __future__ import annotations

import io
import json
from dataclasses import dataclass, field
from pathlib import Path

import fitz  # PyMuPDF
from PIL import Image, ImageDraw, ImageFont

PDF_MIME = "application/pdf"
PNG_MIME = "image/png"
JPG_MIME = "image/jpeg"


@dataclass
class AuthUser:
    email: str
    password: str
    access_token: str
    refresh_token: str
    user: dict
    headers: dict = field(init=False)

    def __post_init__(self) -> None:
        self.headers = {"Authorization": f"Bearer {self.access_token}"}


def make_sample_pdf(pages: int = 3) -> bytes:
    """Create a multi-page PDF with headings, paragraphs, a ruled table and an embedded image."""
    doc = fitz.open()
    doc.set_metadata({"title": "PDF MASTER Sample Report", "author": "Test Suite"})

    page = doc.new_page(width=595, height=842)
    page.insert_text((56, 64), "Quarterly Report", fontsize=22, fontname="helv")
    page.insert_text((56, 92), "Prepared for the PDF MASTER automated test suite.", fontsize=11, fontname="helv")
    page.insert_text((56, 118), "Revenue grew across every region this quarter.", fontsize=11, fontname="helv")

    rows = [
        ["Region", "Q1", "Q2"],
        ["North", "120", "150"],
        ["South", "90", "110"],
    ]
    x0, y0, col_w, row_h = 56, 160, 140, 28
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            rect = fitz.Rect(x0 + c * col_w, y0 + r * row_h, x0 + (c + 1) * col_w, y0 + (r + 1) * row_h)
            page.draw_rect(rect, color=(0.1, 0.1, 0.1), width=0.9)
            page.insert_text((rect.x0 + 8, rect.y0 + 19), value, fontsize=11, fontname="helv")
    page.insert_text((56, 280), "The table above summarises regional performance.", fontsize=11, fontname="helv")

    if pages >= 2:
        page2 = doc.new_page(width=595, height=842)
        page2.insert_text((56, 64), "Second page content", fontsize=18, fontname="helv")
        page2.insert_text((56, 96), "This page includes an embedded image and more paragraph text.", fontsize=11, fontname="helv")
        page2.insert_text((56, 120), "It helps verify images survive conversion to Word and PowerPoint.", fontsize=11, fontname="helv")
        img = Image.new("RGB", (300, 200), (37, 99, 235))
        draw = ImageDraw.Draw(img)
        draw.rectangle((30, 30, 270, 170), fill=(219, 234, 254))
        draw.ellipse((100, 50, 200, 150), fill=(29, 78, 216))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        page2.insert_image(fitz.Rect(56, 160, 356, 360), stream=buf.getvalue())

    for number in range(3, pages + 1):
        extra = doc.new_page(width=595, height=842)
        extra.insert_text((56, 64), f"Third page for splitting — section {number}", fontsize=16, fontname="helv")
        extra.insert_text((56, 96), "Use this page to verify split ranges and page rotation.", fontsize=11, fontname="helv")
    return doc.tobytes(garbage=4, deflate=True)


def make_two_table_pdf() -> bytes:
    """Create a one-page PDF with two separate ruled tables (for multi-table extraction tests)."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_text((56, 56), "Two tables on one page", fontsize=16, fontname="helv")
    tables = [
        (100, [["Product", "Units"], ["Alpha", "10"], ["Beta", "20"]]),
        (300, [["Region", "Total"], ["North", "120"], ["South", "90"]]),
    ]
    x0, col_w, row_h = 56, 140, 28
    for y0, rows in tables:
        for r, row in enumerate(rows):
            for c, value in enumerate(row):
                rect = fitz.Rect(x0 + c * col_w, y0 + r * row_h, x0 + (c + 1) * col_w, y0 + (r + 1) * row_h)
                page.draw_rect(rect, color=(0.1, 0.1, 0.1), width=0.9)
                page.insert_text((rect.x0 + 8, rect.y0 + 19), value, fontsize=11, fontname="helv")
    return doc.tobytes(garbage=4, deflate=True)


def make_appendix_pdf() -> bytes:
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_text((56, 64), "Appendix A", fontsize=22, fontname="helv")
    page.insert_text((56, 100), "Additional terms and conditions for the merged document.", fontsize=11, fontname="helv")
    return doc.tobytes(garbage=4, deflate=True)


def _font(size: int):
    candidates = [
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for candidate in candidates:
        if Path(candidate).is_file():
            try:
                return ImageFont.truetype(candidate, size)
            except OSError:
                continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # Pillow < 10.1
        return ImageFont.load_default()


def make_scanned_pdf() -> bytes:
    """A one-page PDF containing only an image of large printed text (no text layer)."""
    img = Image.new("RGB", (1240, 1754), "white")
    draw = ImageDraw.Draw(img)
    font_big = _font(84)
    font_small = _font(56)
    draw.text((110, 320), "HELLO PDF MASTER", fill="black", font=font_big)
    draw.text((110, 470), "OCR TEST 2026", fill="black", font=font_big)
    draw.text((110, 640), "Searchable document sample", fill="black", font=font_small)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_image(page.rect, stream=buf.getvalue())
    data = doc.tobytes(garbage=4, deflate=True)
    doc.close()
    return data


def make_image_bytes(fmt: str = "PNG", color: tuple[int, int, int] = (220, 40, 40), size: tuple[int, int] = (320, 220)) -> bytes:
    img = Image.new("RGB", size, color)
    draw = ImageDraw.Draw(img)
    draw.rectangle((size[0] // 4, size[1] // 4, size[0] * 3 // 4, size[1] * 3 // 4), fill=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def make_image_only_pdf() -> bytes:
    """One page containing a non-text photo-like image, used for 'no text' tests."""
    return make_scanned_pdf()


def make_compressible_pdf(pages: int = 2) -> bytes:
    """A PDF with large high-quality JPEG images so compression produces measurable savings."""
    width, height = 1600, 2200
    img = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(img)
    for y in range(height):
        ratio = y / height
        draw.line((0, y, width, y), fill=(int(30 + 120 * ratio), int(90 + 100 * ratio), int(220 - 80 * ratio)))
    for i in range(12):
        draw.rounded_rectangle(
            (120 + i * 90, 500 + (i % 4) * 280, 420 + i * 90, 720 + (i % 4) * 280),
            radius=36,
            fill=(255, 255 - i * 12, 255 - i * 8),
        )
    draw.text((160, 180), "Compression Test Document", fill="white", font=_font(96))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=96)
    jpeg = buf.getvalue()
    doc = fitz.open()
    for _ in range(pages):
        page = doc.new_page(width=595, height=842)
        page.insert_image(page.rect, stream=jpeg)
    data = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return data


def convert(client, tool: str, files: list[tuple[str, bytes, str]], options: dict | None = None, headers: dict | None = None):
    multipart = [("files", (name, payload, mime)) for name, payload, mime in files]
    return client.post(
        f"/api/v1/tools/{tool}/convert",
        files=multipart,
        data={"options": json.dumps(options or {})},
        headers=headers or {},
    )


def convert_ok(client, tool: str, files: list[tuple[str, bytes, str]], options: dict | None = None, headers: dict | None = None) -> dict:
    response = convert(client, tool, files, options, headers)
    assert response.status_code == 200, f"{tool} returned {response.status_code}: {response.text}"
    job = response.json()
    assert job["status"] == "completed", f"{tool} failed: {job.get('error_message')} ({job.get('error_code')})"
    return job


def download(client, job: dict, headers: dict | None = None):
    assert job.get("download_url"), "completed job has no download URL"
    return client.get(job["download_url"], headers=headers or {})
