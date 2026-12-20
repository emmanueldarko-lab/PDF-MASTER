"""PDF security: add AES-256 password protection or remove it with the correct password."""

from __future__ import annotations

import io

from pypdf import PdfWriter
from pypdf.constants import UserAccessPermissions as UAP

from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.common import parse_bool, pdf_reader, single_input
from app.utils.filenames import stem_of

PDF_MIME = "application/pdf"


def _permission_flags(allow_printing: bool, allow_copying: bool) -> int:
    # Keep forms/annotations usable; modification and page assembly stay disallowed.
    flags = int(UAP.FILL_FORM_FIELDS) | int(UAP.ADD_OR_MODIFY)
    if allow_printing:
        flags |= int(UAP.PRINT) | int(UAP.PRINT_TO_REPRESENTATION)
    if allow_copying:
        flags |= int(UAP.EXTRACT) | int(UAP.EXTRACT_TEXT_AND_GRAPHICS)
    return flags


def _protect(source: InputFile, options: dict) -> ProcessResult:
    user_password = str(options.get("password") or "")
    owner_password = str(options.get("owner_password") or "") or user_password
    if not user_password:
        raise ProcessingError("Enter a password to protect this PDF.", "missing_password", 400)
    if len(user_password) > 128:
        raise ProcessingError("The password is too long (maximum 128 characters).", "invalid_password", 400)
    allow_printing = parse_bool(options.get("allow_printing"), True)
    allow_copying = parse_bool(options.get("allow_copying"), True)

    reader = pdf_reader(source.data, allow_encrypted=True)
    if reader.is_encrypted:
        raise ProcessingError(
            "This PDF is already password protected. Unlock it first before adding a new password.",
            "already_encrypted",
            400,
        )
    if len(reader.pages) < 1:
        raise ProcessingError("The PDF contains no pages.", "empty_pdf", 400)

    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    writer.add_metadata({"/Producer": "PDF MASTER"})
    flags = _permission_flags(allow_printing, allow_copying)
    writer.encrypt(
        user_password=user_password,
        owner_password=owner_password,
        permissions_flag=flags,
        algorithm="AES-256",
    )
    buffer = io.BytesIO()
    writer.write(buffer)
    stem = stem_of(source.filename, "document")
    return ProcessResult(
        data=buffer.getvalue(),
        filename=f"{stem}_protected.pdf",
        content_type=PDF_MIME,
        metadata={
            "pages": len(reader.pages),
            "mode": "protect",
            "encryption": "AES-256",
            "allow_printing": allow_printing,
            "allow_copying": allow_copying,
        },
    )


def _unlock(source: InputFile, options: dict) -> ProcessResult:
    password = str(options.get("password") or "")
    if not password:
        raise ProcessingError("Enter the current password to unlock this PDF.", "missing_password", 400)
    reader = pdf_reader(source.data, allow_encrypted=True)
    if not reader.is_encrypted:
        raise ProcessingError("This PDF is not password protected.", "not_encrypted", 400)
    try:
        result = reader.decrypt(password)
    except Exception as exc:
        raise ProcessingError("Incorrect password. The PDF could not be unlocked.", "incorrect_password", 400) from exc
    if not result:
        raise ProcessingError("Incorrect password. The PDF could not be unlocked.", "incorrect_password", 400)
    if len(reader.pages) < 1:
        raise ProcessingError("The PDF contains no pages.", "empty_pdf", 400)

    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    buffer = io.BytesIO()
    writer.write(buffer)
    stem = stem_of(source.filename, "document")
    return ProcessResult(
        data=buffer.getvalue(),
        filename=f"{stem}_unlocked.pdf",
        content_type=PDF_MIME,
        metadata={"pages": len(reader.pages), "mode": "unlock", "encryption": "none"},
    )


def process(files: list[InputFile], options: dict, ctx: ProcessContext) -> ProcessResult:
    source = single_input(files)
    mode = str(options.get("mode") or "protect").strip().lower()
    if mode == "protect":
        return _protect(source, options)
    if mode in {"unlock", "remove"}:
        return _unlock(source, options)
    raise ProcessingError("Invalid security mode. Choose protect or unlock.", "invalid_option", 400)
