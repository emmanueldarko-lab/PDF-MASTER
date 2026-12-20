"""Health endpoint used by Render, Docker and uptime monitors."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.processors.common import tesseract_available
from app.storage import get_storage

router = APIRouter(tags=["Health"])


def _health_payload(db: Session) -> tuple[dict, int]:
    settings = get_settings()
    database_ok = True
    database_error = None
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - depends on infrastructure failure
        database_ok = False
        database_error = type(exc).__name__
    payload = {
        "status": "ok" if database_ok else "degraded",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "checks": {
            "database": "ok" if database_ok else f"error: {database_error}",
            "storage_backend": settings.storage_backend,
            "storage": "ok" if settings.storage_backend != "local" or settings.storage_root.exists() else "missing",
            "ocr": "available" if tesseract_available(settings) else "unavailable",
            "queue": "celery" if settings.use_celery else "inline",
        },
    }
    return payload, 200 if database_ok else 503


@router.get("/health")
def health(db: Session = Depends(get_db)) -> JSONResponse:
    payload, code = _health_payload(db)
    return JSONResponse(payload, status_code=code)


@router.get("/api/v1/health", include_in_schema=False)
def health_v1(db: Session = Depends(get_db)) -> JSONResponse:
    payload, code = _health_payload(db)
    return JSONResponse(payload, status_code=code)
