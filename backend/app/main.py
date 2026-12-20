"""PDF MASTER FastAPI application entry point."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError, ProgrammingError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api import auth, dashboard, health, history, jobs, plans, tools, users
from app.core.config import get_settings
from app.core.rate_limit import RateLimitMiddleware
from app.database.session import SessionLocal, engine
from app.database.base import Base
from app.services.plans import seed_plans
from app.storage import get_storage

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("pdfmaster")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.auto_create_tables:
        # Convenient for local development and tests; production uses Alembic migrations.
        import app.models  # noqa: F401  (register all ORM models)

        Base.metadata.create_all(bind=engine)
    try:
        with SessionLocal() as db:
            seed_plans(db)
    except (OperationalError, ProgrammingError):
        logger.warning("Database tables are not ready yet. Run 'alembic upgrade head' before serving requests.")
    try:
        get_storage(settings)
    except Exception as exc:  # storage may be temporarily unreachable at boot
        logger.warning("Storage backend initialisation failed: %s", exc)
    logger.info(
        "%s %s started (env=%s, queue=%s, storage=%s)",
        settings.app_name,
        settings.app_version,
        settings.environment,
        "celery" if settings.use_celery else "inline",
        settings.storage_backend,
    )
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title="PDF MASTER API",
        version=settings.app_version,
        description=(
            "Professional PDF conversion and document management API. "
            "Supports text, Word, Excel, PowerPoint, image, OCR, compression, merge, split, rotation and security tools. "
            "PDF MASTER is a product of Emmanuel Darko Programs (Emmanet), founded and led by Emmanuel Darko."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
        contact={"name": "Emmanuel Darko Programs (Emmanet)", "url": settings.frontend_url},
        license_info={"name": "Proprietary"},
    )

    # Order matters: the last added middleware is the outermost layer.
    @application.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        if settings.is_production:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response

    if "*" not in settings.trusted_host_list:
        application.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.trusted_host_list)
    application.add_middleware(RateLimitMiddleware)

    origins = settings.cors_origin_list
    allow_all = "*" in origins
    cors_kwargs: dict = {
        "allow_methods": ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        "allow_headers": ["Authorization", "Content-Type", "Accept"],
        "expose_headers": ["Content-Disposition", "X-RateLimit-Limit", "X-RateLimit-Remaining"],
        "max_age": 600,
    }
    if allow_all:
        cors_kwargs["allow_origins"] = []
        cors_kwargs["allow_origin_regex"] = ".*"
        cors_kwargs["allow_credentials"] = False
    else:
        cors_kwargs["allow_origins"] = origins
        cors_kwargs["allow_credentials"] = True
        if settings.cors_origin_regex:
            cors_kwargs["allow_origin_regex"] = settings.cors_origin_regex
    application.add_middleware(CORSMiddleware, **cors_kwargs)

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
        errors = exc.errors()
        first = errors[0] if errors else {"loc": (), "msg": "Invalid request", "type": "value_error"}
        location = ".".join(str(part) for part in first.get("loc", ()) if part not in {"body", "query", "path"})
        message = str(first.get("msg", "Invalid request"))
        detail = f"{location}: {message}" if location else message
        return JSONResponse(
            status_code=422,
            content={
                "detail": detail,
                "errors": [
                    {
                        "loc": [str(part) for part in error.get("loc", ())],
                        "msg": str(error.get("msg", "")),
                        "type": str(error.get("type", "")),
                    }
                    for error in errors
                ],
            },
        )

    application.include_router(health.router)
    prefix = settings.api_v1_prefix
    application.include_router(auth.router, prefix=prefix)
    application.include_router(users.router, prefix=prefix)
    application.include_router(tools.router, prefix=prefix)
    application.include_router(jobs.router, prefix=prefix)
    application.include_router(history.router, prefix=prefix)
    application.include_router(dashboard.router, prefix=prefix)
    application.include_router(plans.router, prefix=prefix)

    @application.get("/", include_in_schema=False)
    def root() -> dict:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "docs": "/docs",
            "health": "/health",
            "api": settings.api_v1_prefix,
        }

    return application


app = create_app()
