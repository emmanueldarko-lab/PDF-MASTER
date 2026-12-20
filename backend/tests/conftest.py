"""Shared test configuration. Environment variables are set before importing the app."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest

TEST_ROOT = Path(tempfile.mkdtemp(prefix="pdfmaster-tests-"))
TEST_DB = TEST_ROOT / "test.db"
TEST_STORAGE = TEST_ROOT / "storage"

os.environ.update(
    {
        "ENVIRONMENT": "test",
        "SECRET_KEY": "test-secret-key-for-pdf-master-automated-tests-0123456789",
        "DATABASE_URL": f"sqlite:///{TEST_DB.as_posix()}",
        "STORAGE_BACKEND": "local",
        "STORAGE_LOCAL_PATH": str(TEST_STORAGE),
        "BCRYPT_ROUNDS": "4",
        "RATE_LIMIT_PER_MINUTE": "10000",
        "AUTO_CREATE_TABLES": "true",
        "MAX_UPLOAD_MB": "50",
        "MAX_UPLOAD_MB_LIMIT": "100",
        "MAX_TOTAL_UPLOAD_MB": "200",
        "USE_CELERY": "false",
        "REDIS_URL": "",
        "CORS_ORIGINS": "http://localhost:5173",
        "FILE_RETENTION_HOURS": "24",
    }
)

from fastapi.testclient import TestClient  # noqa: E402

from app.database.session import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.processors.common import tesseract_available  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from tests.helpers import AuthUser  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def auth(client: TestClient) -> AuthUser:
    import uuid

    email = f"user-{uuid.uuid4().hex[:12]}@example.com"
    password = "TestPass123!"
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": "Test User"},
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return AuthUser(
        email=email,
        password=password,
        access_token=data["access_token"],
        refresh_token=data["refresh_token"],
        user=data["user"],
    )


@pytest.fixture(scope="session")
def ocr_ready() -> bool:
    return tesseract_available(get_settings())


def pytest_sessionfinish(session, exitstatus):  # noqa: ANN001
    # Keep the temporary directory when debugging failures; clean it on success.
    if exitstatus == 0:
        import shutil

        shutil.rmtree(TEST_ROOT, ignore_errors=True)
