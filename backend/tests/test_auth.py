"""Authentication, JWT refresh rotation, profile management and authorization."""

from __future__ import annotations

import uuid
from datetime import timedelta

from sqlalchemy import select

from app.core.security import create_token
from app.database.session import SessionLocal
from app.models import User
from tests.helpers import make_sample_pdf, PDF_MIME, convert, convert_ok


def _email() -> str:
    return f"auth-{uuid.uuid4().hex[:12]}@example.com"


def _register(client, email: str | None = None, password: str = "TestPass123!", full_name: str = "Ada Lovelace"):
    return client.post(
        "/api/v1/auth/register",
        json={"email": email or _email(), "password": password, "full_name": full_name},
    )


def test_register_login_and_me(client):
    email = _email()
    response = _register(client, email)
    assert response.status_code == 201
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 1800
    assert data["user"]["email"] == email
    assert data["user"]["plan"]["slug"] == "free"
    assert data["user"]["full_name"] == "Ada Lovelace"
    assert "password" not in data["user"]

    headers = {"Authorization": f"Bearer {data['access_token']}"}
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == email

    users_me = client.get("/api/v1/users/me", headers=headers)
    assert users_me.status_code == 200
    assert users_me.json()["id"] == data["user"]["id"]

    login = client.post("/api/v1/auth/login", json={"email": email.upper(), "password": "TestPass123!"})
    assert login.status_code == 200
    assert login.json()["user"]["id"] == data["user"]["id"]


def test_password_is_hashed_in_database(client):
    email = _email()
    response = _register(client, email, password="PlainTextSecret1!")
    assert response.status_code == 201
    with SessionLocal() as db:
        user = db.execute(select(User).where(User.email == email)).scalar_one()
        assert user.password_hash != "PlainTextSecret1!"
        assert user.password_hash.startswith("$2")


def test_duplicate_registration_and_validation(client):
    email = _email()
    assert _register(client, email).status_code == 201
    duplicate = _register(client, email)
    assert duplicate.status_code == 409
    assert "already exists" in duplicate.json()["detail"]

    weak = _register(client, password="short")
    assert weak.status_code == 422
    invalid_email = client.post("/api/v1/auth/register", json={"email": "not-an-email", "password": "TestPass123!"})
    assert invalid_email.status_code == 422


def test_login_rejects_bad_credentials(client):
    email = _email()
    assert _register(client, email).status_code == 201
    wrong = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword!"})
    assert wrong.status_code == 401
    assert wrong.json()["detail"] == "Incorrect email or password."
    unknown = client.post("/api/v1/auth/login", json={"email": _email(), "password": "TestPass123!"})
    assert unknown.status_code == 401


def test_protected_endpoints_require_authentication(client):
    for method, path in [
        ("get", "/api/v1/auth/me"),
        ("get", "/api/v1/users/me"),
        ("get", "/api/v1/dashboard"),
        ("get", "/api/v1/history"),
        ("get", "/api/v1/jobs"),
    ]:
        response = getattr(client, method)(path)
        assert response.status_code == 401, path
        assert response.headers.get("www-authenticate") == "Bearer"


def test_invalid_and_expired_tokens_are_rejected(client):
    garbage = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer not.a.real.token"})
    assert garbage.status_code == 401

    email = _email()
    data = _register(client, email).json()
    user_id = data["user"]["id"]
    expired, _jti, _expires = create_token(str(user_id), "access", timedelta(seconds=-10))
    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert response.status_code == 401

    refresh_as_access = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {data['refresh_token']}"})
    assert refresh_as_access.status_code == 401


def test_refresh_token_rotation_and_logout(client):
    email = _email()
    data = _register(client, email).json()
    first_refresh = data["refresh_token"]

    refreshed = client.post("/api/v1/auth/refresh", json={"refresh_token": first_refresh})
    assert refreshed.status_code == 200
    new_data = refreshed.json()
    assert new_data["refresh_token"] != first_refresh
    assert new_data["access_token"] != data["access_token"]

    # The old refresh token is revoked immediately after rotation.
    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": first_refresh})
    assert reused.status_code == 401

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_data['access_token']}"})
    assert me.status_code == 200

    logout = client.post("/api/v1/auth/logout", json={"refresh_token": new_data["refresh_token"]})
    assert logout.status_code == 200
    after_logout = client.post("/api/v1/auth/refresh", json={"refresh_token": new_data["refresh_token"]})
    assert after_logout.status_code == 401


def test_profile_update_and_email_conflict(client):
    first = _register(client).json()
    second = _register(client).json()
    headers = {"Authorization": f"Bearer {first['access_token']}"}

    updated = client.patch("/api/v1/users/me", json={"full_name": "  Grace   Hopper  "}, headers=headers)
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Grace Hopper"

    new_email = _email()
    changed = client.patch("/api/v1/users/me", json={"email": new_email}, headers=headers)
    assert changed.status_code == 200
    assert changed.json()["email"] == new_email

    conflict = client.patch("/api/v1/users/me", json={"email": second["user"]["email"]}, headers=headers)
    assert conflict.status_code == 409


def test_password_change_revokes_old_sessions(client):
    email = _email()
    data = _register(client, email, password="OldPassword123!").json()
    headers = {"Authorization": f"Bearer {data['access_token']}"}

    wrong = client.post(
        "/api/v1/users/me/password",
        json={"current_password": "NotMyPassword", "new_password": "NewPassword456!"},
        headers=headers,
    )
    assert wrong.status_code == 400

    same = client.post(
        "/api/v1/users/me/password",
        json={"current_password": "OldPassword123!", "new_password": "OldPassword123!"},
        headers=headers,
    )
    assert same.status_code == 400

    changed = client.post(
        "/api/v1/users/me/password",
        json={"current_password": "OldPassword123!", "new_password": "NewPassword456!"},
        headers=headers,
    )
    assert changed.status_code == 200
    new_tokens = changed.json()
    assert new_tokens["refresh_token"] != data["refresh_token"]

    old_refresh = client.post("/api/v1/auth/refresh", json={"refresh_token": data["refresh_token"]})
    assert old_refresh.status_code == 401
    old_login = client.post("/api/v1/auth/login", json={"email": email, "password": "OldPassword123!"})
    assert old_login.status_code == 401
    new_login = client.post("/api/v1/auth/login", json={"email": email, "password": "NewPassword456!"})
    assert new_login.status_code == 200


def test_job_belongs_to_its_owner(client, auth):
    pdf = make_sample_pdf()
    job = convert_ok(client, "pdf_to_text", [("private.pdf", pdf, PDF_MIME)], {"format": "txt"}, headers=auth.headers)

    assert client.get(f"/api/v1/jobs/{job['id']}").status_code == 404
    other = _register(client).json()
    other_headers = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get(f"/api/v1/jobs/{job['id']}", headers=other_headers).status_code == 404
    assert client.get(f"/api/v1/jobs/{job['id']}/download", headers=other_headers).status_code == 404
    assert client.get(f"/api/v1/jobs/{job['id']}", headers=auth.headers).status_code == 200
    assert client.get(f"/api/v1/jobs/{job['id']}/download", headers=auth.headers).status_code == 200


def test_anonymous_jobs_are_accessible_by_capability_url(client):
    job = convert_ok(client, "pdf_to_text", [("guest.pdf", make_sample_pdf(), PDF_MIME)], {"format": "txt"})
    fetched = client.get(f"/api/v1/jobs/{job['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["input_filename"] == "guest.pdf"
    assert client.get(f"/api/v1/jobs/{job['id']}/download").status_code == 200


def test_dashboard_and_history_after_conversion(client, auth):
    pdf = make_sample_pdf()
    job = convert_ok(client, "pdf_to_text", [("history.pdf", pdf, PDF_MIME)], {"format": "txt"}, headers=auth.headers)
    assert job["result_filename"] == "history.txt"

    history = client.get("/api/v1/history", headers=auth.headers)
    assert history.status_code == 200
    body = history.json()
    assert body["total"] == 1
    assert body["items"][0]["tool"] == "pdf_to_text"
    assert body["items"][0]["input_filename"] == "history.pdf"
    assert body["items"][0]["output_filename"] == "history.txt"
    assert body["items"][0]["can_download"] is True

    download = client.get(f"/api/v1/jobs/{job['id']}/download", headers=auth.headers)
    assert download.status_code == 200
    assert download.text.startswith("Quarterly Report")

    dashboard = client.get("/api/v1/dashboard", headers=auth.headers)
    assert dashboard.status_code == 200
    data = dashboard.json()
    assert data["total_conversions"] == 1
    assert data["successful_conversions"] == 1
    assert data["failed_conversions"] == 0
    assert data["total_downloads"] == 1
    assert data["monthly_used"] == 1
    assert data["monthly_limit"] == 25
    assert data["plan"]["slug"] == "free"
    assert len(data["recent"]) == 1
    assert data["recent"][0]["can_download"] is True
    assert data["tool_usage"] == [{"tool": "pdf_to_text", "count": 1}]
    assert data["storage_used_bytes"] > 0

    jobs = client.get("/api/v1/jobs", headers=auth.headers)
    assert jobs.status_code == 200
    assert jobs.json()["total"] == 1
    assert jobs.json()["items"][0]["id"] == job["id"]

    filtered = client.get("/api/v1/history", params={"tool": "merge_pdf"}, headers=auth.headers)
    assert filtered.json()["total"] == 0
    searched = client.get("/api/v1/history", params={"search": "history"}, headers=auth.headers)
    assert searched.json()["total"] == 1


def test_kebab_case_tool_slugs_are_accepted(client, auth):
    """The browser uses URL-style slugs (pdf-to-text); jobs, filters and history must stay canonical."""
    pdf = make_sample_pdf()
    job = convert_ok(client, "pdf-to-text", [("kebab.pdf", pdf, PDF_MIME)], {"format": "txt"}, headers=auth.headers)
    assert job["tool"] == "pdf_to_text"
    assert job["result_filename"] == "kebab.txt"

    by_kebab = client.get("/api/v1/history", params={"tool": "pdf-to-text"}, headers=auth.headers)
    assert by_kebab.status_code == 200
    assert by_kebab.json()["total"] == 1
    by_canonical = client.get("/api/v1/history", params={"tool": "pdf_to_text"}, headers=auth.headers)
    assert by_canonical.json()["total"] == 1
    jobs = client.get("/api/v1/jobs", params={"tool": "pdf-to-text"}, headers=auth.headers)
    assert jobs.status_code == 200
    assert jobs.json()["total"] == 1

    unknown = convert(client, "not-a-real-tool", [("kebab.pdf", pdf, PDF_MIME)])
    assert unknown.status_code == 404
