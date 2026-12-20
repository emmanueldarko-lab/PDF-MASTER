"""Health, API documentation, tool registry and plan endpoints."""

from __future__ import annotations

from tests.helpers import make_sample_pdf, PDF_MIME, convert, convert_ok


def test_root_and_health(client):
    root = client.get("/")
    assert root.status_code == 200
    assert root.json()["service"] == "PDF MASTER"

    health = client.get("/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["checks"]["database"] == "ok"
    assert body["checks"]["queue"] == "inline"
    assert body["version"] == "1.0.0"

    alias = client.get("/api/v1/health")
    assert alias.status_code == 200
    assert alias.json()["status"] == "ok"


def test_api_documentation_loads(client):
    docs = client.get("/docs")
    assert docs.status_code == 200
    assert "swagger" in docs.text.lower()

    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    schema = openapi.json()
    assert schema["info"]["title"] == "PDF MASTER API"
    paths = schema["paths"]
    for expected in [
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/tools",
        "/api/v1/tools/{tool}/convert",
        "/api/v1/jobs/{job_id}",
        "/api/v1/jobs/{job_id}/download",
        "/api/v1/history",
        "/api/v1/dashboard",
        "/api/v1/users/me",
        "/api/v1/plans",
    ]:
        assert expected in paths, f"missing OpenAPI path {expected}"


def test_tools_registry_lists_all_twelve_tools(client):
    response = client.get("/api/v1/tools")
    assert response.status_code == 200
    body = response.json()
    slugs = {tool["slug"] for tool in body["tools"]}
    assert slugs == {
        "pdf_to_text",
        "pdf_to_word",
        "pdf_to_excel",
        "pdf_to_powerpoint",
        "pdf_to_images",
        "image_to_pdf",
        "merge_pdf",
        "split_pdf",
        "compress_pdf",
        "rotate_pdf",
        "ocr_pdf",
        "protect_pdf",
    }
    assert len(body["tools"]) == 12
    limits = body["limits"]
    assert limits["max_upload_mb"] == 50
    assert limits["max_upload_mb_limit"] == 100
    assert limits["file_retention_hours"] == 24
    assert limits["max_pages_per_document"] == 500
    merge = next(tool for tool in body["tools"] if tool["slug"] == "merge_pdf")
    assert merge["multiple"] is True and merge["min_files"] == 2


def test_plans_are_seeded(client):
    response = client.get("/api/v1/plans")
    assert response.status_code == 200
    plans = response.json()
    assert [plan["slug"] for plan in plans] == ["free", "pro", "business"]
    assert plans[0]["price_cents"] == 0
    assert plans[0]["monthly_conversion_limit"] == 25
    assert plans[1]["price_cents"] == 1200


def test_unknown_tool_returns_404(client):
    response = convert(client, "not_a_real_tool", [("sample.pdf", make_sample_pdf(), PDF_MIME)])
    assert response.status_code == 404
    assert "Unknown tool" in response.json()["detail"]


def test_invalid_options_payload_is_rejected(client):
    pdf = make_sample_pdf()
    bad_json = client.post(
        "/api/v1/tools/pdf_to_text/convert",
        files=[("files", ("sample.pdf", pdf, PDF_MIME))],
        data={"options": "{not json"},
    )
    assert bad_json.status_code == 400
    not_object = client.post(
        "/api/v1/tools/pdf_to_text/convert",
        files=[("files", ("sample.pdf", pdf, PDF_MIME))],
        data={"options": '["txt"]'},
    )
    assert not_object.status_code == 400


def test_missing_file_is_rejected(client):
    response = client.post("/api/v1/tools/pdf_to_text/convert", data={"options": "{}"})
    assert response.status_code == 422


def test_convert_alias_route_works(client):
    response = client.post(
        "/api/v1/convert/pdf_to_text",
        files=[("files", ("sample.pdf", make_sample_pdf(), PDF_MIME))],
        data={"options": '{"format": "txt"}'},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "completed"


def test_tool_metadata_matches_processing(client):
    job = convert_ok(client, "pdf_to_text", [("sample.pdf", make_sample_pdf(), PDF_MIME)], {"format": "txt"})
    assert job["result_filename"] == "sample.txt"
    assert job["result_metadata"]["pages"] == 3
    assert job["processing_ms"] is not None
    assert job["is_downloadable"] is True
