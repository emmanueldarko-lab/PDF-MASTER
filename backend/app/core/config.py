"""Application configuration loaded exclusively from environment variables."""

from __future__ import annotations

import logging
import secrets
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger("pdfmaster.config")

BACKEND_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR_STR = str(BACKEND_DIR)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BACKEND_DIR / ".env", BACKEND_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_name: str = "PDF MASTER"
    app_version: str = "1.0.0"
    environment: Literal["development", "test", "production"] = "development"
    api_v1_prefix: str = "/api/v1"
    debug: bool = False
    frontend_url: str = "http://localhost:5173"

    # Security
    secret_key: str = ""
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7
    bcrypt_rounds: int = 12
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    cors_origin_regex: str = ""
    trusted_hosts: str = "*"

    # Database
    database_url: str = ""
    auto_create_tables: bool = False
    db_echo: bool = False

    # Storage
    storage_backend: Literal["local", "s3"] = "local"
    storage_local_path: str = ""
    s3_endpoint: str = ""
    s3_access_key: str = ""
    s3_secret_key: str = ""
    s3_bucket: str = "pdf-master"
    s3_region: str = "us-east-1"
    s3_secure: bool = True

    # Queue
    use_celery: bool = False
    redis_url: str = ""
    celery_broker_url: str = ""
    celery_result_backend: str = ""

    # Limits
    max_upload_mb: int = 50
    max_upload_mb_limit: int = 100
    max_total_upload_mb: int = 200
    max_files_per_job: int = 50
    max_pages_per_document: int = 500
    conversion_timeout_seconds: int = 180
    rate_limit_per_minute: int = 120
    file_retention_hours: int = 24

    # OCR
    tesseract_cmd: str = "tesseract"
    ocr_default_language: str = "eng"
    ocr_max_dpi: int = 300

    @field_validator("secret_key", mode="before")
    @classmethod
    def _clean_secret(cls, value: object) -> str:
        return str(value or "").strip()

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _clean_origins(cls, value: object) -> str:
        if isinstance(value, (list, tuple)):
            return ",".join(str(item) for item in value)
        return str(value or "")

    @model_validator(mode="after")
    def _validate(self) -> "Settings":
        if self.max_upload_mb_limit > 100:
            raise ValueError("MAX_UPLOAD_MB_LIMIT cannot exceed 100 MB")
        if self.max_upload_mb > self.max_upload_mb_limit:
            raise ValueError("MAX_UPLOAD_MB cannot exceed MAX_UPLOAD_MB_LIMIT")
        if self.max_upload_mb < 1:
            raise ValueError("MAX_UPLOAD_MB must be at least 1")
        if self.max_total_upload_mb < self.max_upload_mb:
            raise ValueError("MAX_TOTAL_UPLOAD_MB must be >= MAX_UPLOAD_MB")
        if self.use_celery and not self.redis_url:
            raise ValueError("REDIS_URL is required when USE_CELERY=true")
        if self.storage_backend == "s3":
            missing = [
                name
                for name, value in (
                    ("S3_ENDPOINT", self.s3_endpoint),
                    ("S3_ACCESS_KEY", self.s3_access_key),
                    ("S3_SECRET_KEY", self.s3_secret_key),
                    ("S3_BUCKET", self.s3_bucket),
                )
                if not value
            ]
            if missing:
                raise ValueError(f"Missing S3 configuration: {', '.join(missing)}")
        if not self.secret_key:
            if self.environment == "production":
                raise ValueError("SECRET_KEY must be set in production (minimum 32 characters)")
            self.secret_key = secrets.token_urlsafe(48)
            logger.warning("SECRET_KEY is not set; using an ephemeral development key.")
        if self.environment == "production" and len(self.secret_key) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters in production")
        return self

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def trusted_host_list(self) -> list[str]:
        hosts = [host.strip() for host in self.trusted_hosts.split(",") if host.strip()]
        return hosts or ["*"]

    @property
    def sqlalchemy_database_url(self) -> str:
        """Normalize Render/Heroku-style URLs for SQLAlchemy 2 + psycopg 3."""
        url = (self.database_url or "").strip()
        if not url:
            db_path = (BACKEND_DIR / "var" / "pdfmaster.db").as_posix()
            return f"sqlite:///{db_path}"
        if url.startswith("postgres://"):
            url = "postgresql+psycopg://" + url[len("postgres://") :]
        elif url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    @property
    def is_sqlite(self) -> bool:
        return self.sqlalchemy_database_url.startswith("sqlite")

    @property
    def storage_root(self) -> Path:
        raw = (self.storage_local_path or "").strip() or "var/storage"
        path = Path(raw)
        if not path.is_absolute():
            path = BACKEND_DIR / path
        return path.resolve()

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def max_total_upload_bytes(self) -> int:
        return self.max_total_upload_mb * 1024 * 1024

    @property
    def celery_broker(self) -> str:
        return self.celery_broker_url or self.redis_url

    @property
    def celery_backend(self) -> str:
        return self.celery_result_backend or self.redis_url


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def reset_settings_cache() -> None:
    """Used by tests that swap environment variables between scenarios."""
    get_settings.cache_clear()
