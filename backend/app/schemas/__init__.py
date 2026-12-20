"""Pydantic request and response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class PlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    description: str
    price_cents: int
    currency: str
    monthly_conversion_limit: int | None
    max_file_size_mb: int
    features: list[str]
    sort_order: int


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str
    plan_id: int | None
    plan: PlanOut | None = None
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    full_name: str = Field(default="", max_length=120)

    @field_validator("email")
    @classmethod
    def _lower_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("full_name")
    @classmethod
    def _clean_name(cls, value: str) -> str:
        return " ".join(value.split()).strip()

    @field_validator("password")
    @classmethod
    def _password_bytes(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def _lower_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=10, max_length=4096)


class LogoutRequest(BaseModel):
    refresh_token: str = Field(min_length=10, max_length=4096)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class AccessTokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    email: EmailStr | None = None

    @field_validator("full_name")
    @classmethod
    def _clean_name(cls, value: str | None) -> str | None:
        return " ".join(value.split()).strip() if value is not None else None

    @field_validator("email")
    @classmethod
    def _lower_email(cls, value: EmailStr | None) -> str | None:
        return str(value).strip().lower() if value is not None else None


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("new_password")
    @classmethod
    def _password_bytes(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes")
        return value


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tool: str
    status: str
    progress: int
    options: dict[str, Any] = Field(default_factory=dict)
    result_metadata: dict[str, Any] = Field(default_factory=dict)
    error_message: str | None = None
    error_code: str | None = None
    processing_ms: int | None = None
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None
    input_filename: str = ""
    input_size: int = 0
    result_filename: str | None = None
    result_size: int = 0
    result_expires_at: datetime | None = None
    download_url: str | None = None
    is_downloadable: bool = False


class JobListOut(BaseModel):
    items: list[JobOut]
    total: int
    limit: int
    offset: int


class HistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    job_id: uuid.UUID
    tool: str
    input_filename: str
    output_filename: str | None
    status: str
    input_size: int
    output_size: int
    created_at: datetime
    can_download: bool = False
    download_url: str | None = None


class HistoryListOut(BaseModel):
    items: list[HistoryOut]
    total: int
    limit: int
    offset: int


class ToolUsage(BaseModel):
    tool: str
    count: int


class DashboardOut(BaseModel):
    total_conversions: int
    successful_conversions: int
    failed_conversions: int
    processing_conversions: int
    total_input_bytes: int
    total_output_bytes: int
    storage_used_bytes: int
    total_downloads: int
    monthly_used: int
    monthly_limit: int | None
    plan: PlanOut | None
    recent: list[HistoryOut]
    tool_usage: list[ToolUsage]


class ToolInfo(BaseModel):
    slug: str
    name: str
    short: str
    category: str
    accept: str
    multiple: bool
    popular: bool
    min_files: int
    max_files: int


class LimitsInfo(BaseModel):
    max_upload_mb: int
    max_upload_mb_limit: int
    max_total_upload_mb: int
    max_files_per_job: int
    max_pages_per_document: int
    file_retention_hours: int
    ocr_available: bool
    ocr_default_language: str
    ocr_max_dpi: int


class ToolsResponse(BaseModel):
    tools: list[ToolInfo]
    limits: LimitsInfo


class MessageResponse(BaseModel):
    message: str
