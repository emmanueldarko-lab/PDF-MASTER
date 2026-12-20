"""Validation, authorization, cleanup, plan limits, rate limiting and storage safety."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import Settings, get_settings, reset_settings_cache
from app.main import create_app
from app.database.session import SessionLocal
from app.models import ConversionJob, Document, UsageRecord
from app.processors.base import ProcessingError
from app.processors.registry import get_tool, validate_and_build_inputs
from app.services.cleanup import cleanup_expired
from app.storage import StorageError, get_storage, validate_key
from tests.helpers import PDF_MIME, PNG_MIME, convert, convert_ok, download, make_image_bytes, make_sample_pdf


def _test_settings(**overrides) -> Settings:
    base = dict(
        environment="test",
        secret_key="unit-test-secret-key-0123456789abcdefghijklmnopqrstuvwxyz",
        max_upload_mb=1,
        max_upload_mb_limit=100,
        max_total_upload_mb=1,
        rate_limit_per_minute=10000,
    )
    base.update(overrides)
    return Settings(**base)


def test_fake_pdf_content_is_rejected_even_with_pdf_extension(client):
    response = convert(client, "pdf_to_text", [("not-really.pdf", b"Hello, I am plain text pretending to be a PDF.", PDF_MIME)])
    assert response.status_code == 400
    assert "not a valid PDF" in response.json()["detail"]


def test_corrupt_pdf_is_rejected(client):
    response = convert(client, "pdf_to_text", [("broken.pdf", b"%PDF-1.7\nthis is not a real pdf body", PDF_MIME)])
    assert response.status_code == 400
    assert "damaged" in response.json()["detail"].lower() or "not a valid PDF" in response.json()["detail"]


def test_empty_upload_is_rejected(client):
    response = convert(client, "pdf_to_text", [("empty.pdf", b"", PDF_MIME)])
    assert response.status_code == 400
    assert "empty" in response.json()["detail"].lower()


def test_wrong_file_type_for_tool_is_rejected(client):
    png = make_image_bytes("PNG")
    as_pdf = convert(client, "pdf_to_text", [("picture.png", png, PNG_MIME)])
    assert as_pdf.status_code == 400
    assert "not a valid PDF" in as_pdf.json()["detail"]

    pdf = make_sample_pdf()
    as_image = convert(client, "image_to_pdf", [("document.pdf", pdf, PDF_MIME)])
    assert as_image.status_code == 400
    assert "image" in as_image.json()["detail"].lower()


def test_extension_mismatch_is_rejected(client):
    # A PNG renamed to .pdf must still fail content validation.
    response = convert(client, "pdf_to_text", [("renamed.pdf", make_image_bytes("PNG"), PDF_MIME)])
    assert response.status_code == 400


def test_path_traversal_filename_is_sanitised(client):
    pdf = make_sample_pdf()
    job = convert_ok(client, "pdf_to_text", [("../../evil<name>.pdf", pdf, PDF_MIME)], {"format": "txt"})
    filename = job["result_filename"]
    assert filename is not None
    assert "/" not in filename and "\\" not in filename and ".." not in filename
    assert filename.endswith(".txt")
    assert job["input_filename"].startswith("..") is False or "/" not in job["input_filename"]
    assert "/" not in job["input_filename"]


def test_storage_keys_reject_traversal(tmp_path):
    for bad in ["../secret.txt", "/etc/passwd", "uploads/../../escape", "a\\b", "", "uploads//x", "uploads/./x"]:
        with pytest.raises(StorageError):
            validate_key(bad)
    with pytest.raises(StorageError):
        get_storage().get("../../outside.txt")


def test_upload_size_limits_are_enforced_before_parsing():
    spec = get_tool("pdf_to_text")
    oversized = b"%PDF-1.4\n" + b"0" * (1024 * 1024 + 32)
    with pytest.raises(ProcessingError) as single:
        validate_and_build_inputs(spec, [("big.pdf", oversized, PDF_MIME)], _test_settings())
    assert single.value.code == "file_too_large"
    assert single.value.status_code == 413

    first = b"%PDF-1.4\n" + b"0" * (700 * 1024)
    second = b"%PDF-1.4\n" + b"0" * (700 * 1024)
    with pytest.raises(ProcessingError) as combined:
        validate_and_build_inputs(
            get_tool("merge_pdf"),
            [("one.pdf", first, PDF_MIME), ("two.pdf", second, PDF_MIME)],
            _test_settings(),
        )
    assert combined.value.code == "total_size_exceeded"
    assert combined.value.status_code == 413


def test_too_many_files_are_rejected():
    tiny_pdf = make_sample_pdf()
    files = [(f"file-{index}.pdf", tiny_pdf, PDF_MIME) for index in range(51)]
    with pytest.raises(ProcessingError) as exc:
        validate_and_build_inputs(get_tool("merge_pdf"), files, _test_settings(max_files_per_job=50, max_upload_mb=50, max_total_upload_mb=200))
    assert exc.value.code == "too_many_files"


def test_failed_job_cannot_be_downloaded(client):
    response = convert(
        client,
        "pdf_to_text",
        [("empty-text.pdf", b"%PDF-1.4\n", PDF_MIME)],
    )
    # Invalid PDF is rejected before a job is created.
    assert response.status_code == 400

    # Create a valid job that fails during processing.
    pdf = make_sample_pdf()
    failed = convert(client, "split_pdf", [("report.pdf", pdf, PDF_MIME)], {"mode": "ranges", "ranges": "99"}).json()
    assert failed["status"] == "failed"
    download_response = client.get(f"/api/v1/jobs/{failed['id']}/download")
    assert download_response.status_code == 409
    assert "failed" in download_response.json()["detail"].lower()


def test_unknown_job_returns_404(client):
    assert client.get(f"/api/v1/jobs/{uuid.uuid4()}").status_code == 404
    assert client.get(f"/api/v1/jobs/{uuid.uuid4()}/download").status_code == 404
    assert client.get("/api/v1/jobs/not-a-uuid").status_code == 422


def test_expired_result_returns_410(client):
    job = convert_ok(client, "pdf_to_text", [("expiring.pdf", make_sample_pdf(), PDF_MIME)], {"format": "txt"})
    with SessionLocal() as db:
        result_doc = db.get(Document, uuid.UUID(job["id"])) if False else db.execute(
            select(Document).where(Document.kind == "result", Document.original_filename == "expiring.txt")
        ).scalars().first()
        assert result_doc is not None
        result_doc.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()
        stored_key = result_doc.stored_key
    response = client.get(job["download_url"])
    assert response.status_code == 410
    assert "expired" in response.json()["detail"].lower()
    assert get_storage().exists(stored_key) is True  # cleanup removes it later


def test_cleanup_removes_expired_documents_and_files(client):
    job = convert_ok(client, "pdf_to_text", [("cleanup-me.pdf", make_sample_pdf(), PDF_MIME)], {"format": "txt"})
    with SessionLocal() as db:
        docs = db.execute(
            select(Document).where(
                Document.kind.in_(["upload", "result"]),
                Document.original_filename.in_(["cleanup-me.pdf", "cleanup-me.txt"]),
            )
        ).scalars().all()
        assert len(docs) == 2
        keys = [doc.stored_key for doc in docs]
        for doc in docs:
            doc.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
        db.commit()

    result = cleanup_expired()
    assert result["documents_removed"] >= 2
    for key in keys:
        assert get_storage().exists(key) is False

    with SessionLocal() as db:
        remaining = db.execute(select(Document).where(Document.stored_key.in_(keys))).scalars().all()
        assert remaining == []
        stored_job = db.get(ConversionJob, uuid.UUID(job["id"]))
        assert stored_job is not None
        assert stored_job.result_document_id is None

    assert client.get(job["download_url"]).status_code == 410


def test_plan_monthly_limit_is_enforced(client, auth):
    with SessionLocal() as db:
        user_id = uuid.UUID(auth.user["id"])
        now = datetime.now(timezone.utc)
        for _ in range(25):
            db.add(UsageRecord(user_id=user_id, action="conversion", tool="pdf_to_text", bytes_processed=10, created_at=now))
        db.commit()

    response = convert(
        client, "pdf_to_text", [("limit.pdf", make_sample_pdf(), PDF_MIME)], {"format": "txt"}, headers=auth.headers
    )
    assert response.status_code == 402
    assert "plan limit" in response.json()["detail"].lower()
    assert "25" in response.json()["detail"]


def test_cors_preflight_allows_frontend_origin(client):
    response = client.options(
        "/api/v1/tools",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "GET" in response.headers.get("access-control-allow-methods", "")


def test_rate_limiter_returns_429_after_limit():
    previous = os.environ.get("RATE_LIMIT_PER_MINUTE")
    os.environ["RATE_LIMIT_PER_MINUTE"] = "2"
    reset_settings_cache()
    try:
        # A fresh app gets a fresh in-memory limiter. The socket peer is a public address, so this
        # exercises the same "direct client" path as a deployment without a reverse proxy.
        with TestClient(create_app(), client=("198.51.100.20", 4321)) as direct:
            headers = {"X-Forwarded-For": "203.0.113.207"}
            first = direct.get("/api/v1/tools", headers=headers)
            second = direct.get("/api/v1/tools", headers=headers)
            third = direct.get("/api/v1/tools", headers=headers)
            assert first.status_code == 200
            assert second.status_code == 200
            assert first.headers.get("x-ratelimit-limit") == "2"
            assert third.status_code == 429
            assert third.json()["detail"].startswith("Too many requests")
            assert int(third.headers["retry-after"]) >= 1
            # A direct client cannot dodge the limit by rotating X-Forwarded-For.
            rotated = direct.get("/api/v1/tools", headers={"X-Forwarded-For": "203.0.113.208"})
            assert rotated.status_code == 429
            # Health checks stay exempt from rate limiting.
            for _ in range(3):
                assert direct.get("/health", headers=headers).status_code == 200

        # Behind a loopback/private reverse proxy the forwarding header identifies the real client,
        # so two different visitors behind the same proxy get separate buckets.
        with TestClient(create_app(), client=("10.0.0.7", 4321)) as proxied:
            def call(ip: str):
                return proxied.get("/api/v1/tools", headers={"X-Forwarded-For": f"9.9.9.9, {ip}"})

            assert call("203.0.113.50").status_code == 200
            assert call("203.0.113.50").status_code == 200
            assert call("203.0.113.50").status_code == 429
            assert call("203.0.113.51").status_code == 200
    finally:
        if previous is None:
            os.environ.pop("RATE_LIMIT_PER_MINUTE", None)
        else:
            os.environ["RATE_LIMIT_PER_MINUTE"] = previous
        reset_settings_cache()
        assert get_settings().rate_limit_per_minute == 10000


def test_client_ip_ignores_forwarding_headers_from_direct_clients():
    from app.core.net import resolve_client_ip

    # A direct client cannot change its identity by sending its own forwarding headers.
    assert resolve_client_ip("198.51.100.20", "1.2.3.4", "5.6.7.8") == "198.51.100.20"
    assert resolve_client_ip("testclient", "203.0.113.9", "") == "testclient"
    assert resolve_client_ip(None, "1.2.3.4", "5.6.7.8") == "unknown"


def test_client_ip_uses_rightmost_entry_behind_private_proxy():
    from app.core.net import is_trusted_proxy, resolve_client_ip

    # Render, nginx and Docker sidecars connect from loopback or private ranges.
    assert is_trusted_proxy("127.0.0.1") is True
    assert is_trusted_proxy("10.20.30.40") is True
    assert is_trusted_proxy("172.17.0.2") is True
    assert is_trusted_proxy("::1") is True
    assert is_trusted_proxy("203.0.113.5") is False
    assert is_trusted_proxy("testclient") is False

    # The proxy appends the address it observed on the right, so a client-supplied left-most
    # value is ignored and the right-most valid IP wins.
    assert resolve_client_ip("10.20.30.40", "1.2.3.4, 203.0.113.9", "") == "203.0.113.9"
    assert resolve_client_ip("127.0.0.1", "1.2.3.4,203.0.113.9, not-an-ip", "") == "203.0.113.9"
    assert resolve_client_ip("172.17.0.2", "", "203.0.113.10") == "203.0.113.10"
    assert resolve_client_ip("::1", "2001:db8::5", "") == "2001:db8::5"
    assert resolve_client_ip("10.0.0.5", "garbage", "") == "10.0.0.5"
    assert resolve_client_ip("10.0.0.5", "", "") == "10.0.0.5"
