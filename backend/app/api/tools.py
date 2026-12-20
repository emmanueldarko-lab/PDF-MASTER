"""Tool discovery and conversion submission endpoints."""

from __future__ import annotations

import json
import logging

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.deps import get_optional_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models import ConversionJob, User
from app.processors.base import ProcessingError
from app.processors.common import tesseract_available
from app.processors.registry import TOOL_METADATA, TOOLS, get_tool, validate_and_build_inputs
from app.schemas import JobOut, LimitsInfo, ToolInfo, ToolsResponse
from app.services.jobs import create_job, enqueue_or_run_job
from app.services.uploads import UploadError, read_uploads

logger = logging.getLogger("pdfmaster.api.tools")
router = APIRouter(tags=["Conversion"])


@router.get("/tools", response_model=ToolsResponse)
def list_tools() -> ToolsResponse:
    settings = get_settings()
    tools = []
    for item in TOOL_METADATA:
        spec = TOOLS[item["slug"]]
        tools.append(
            ToolInfo(
                **item,
                min_files=spec.min_files,
                max_files=min(spec.max_files, settings.max_files_per_job),
            )
        )
    limits = LimitsInfo(
        max_upload_mb=settings.max_upload_mb,
        max_upload_mb_limit=settings.max_upload_mb_limit,
        max_total_upload_mb=settings.max_total_upload_mb,
        max_files_per_job=settings.max_files_per_job,
        max_pages_per_document=settings.max_pages_per_document,
        file_retention_hours=settings.file_retention_hours,
        ocr_available=tesseract_available(settings),
        ocr_default_language=settings.ocr_default_language,
        ocr_max_dpi=settings.ocr_max_dpi,
    )
    return ToolsResponse(tools=tools, limits=limits)


async def _convert(
    tool: str,
    files: list[UploadFile],
    options: str,
    user: User | None,
    db: Session,
) -> JobOut:
    settings = get_settings()
    try:
        get_tool(tool)
    except ProcessingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    if len(options or "") > 20_000:
        raise HTTPException(status_code=400, detail="The tool options payload is too large.")
    try:
        parsed_options = json.loads(options or "{}")
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Tool options must be valid JSON.") from exc
    if not isinstance(parsed_options, dict):
        raise HTTPException(status_code=400, detail="Tool options must be a JSON object.")

    try:
        raw_files = await read_uploads(files, settings)
        inputs, _pages = validate_and_build_inputs(get_tool(tool), raw_files, settings)
        job = create_job(db, user=user, tool=tool, inputs=inputs, options=parsed_options)
    except UploadError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except ProcessingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    job_id = job.id
    try:
        await run_in_threadpool(enqueue_or_run_job, job_id)
    except Exception as exc:  # defensive: run_job normally records failures on the job itself
        logger.exception("Could not dispatch job %s", job_id)
        raise HTTPException(status_code=503, detail="The processing service is temporarily unavailable.") from exc

    db.expire_all()
    refreshed = db.get(ConversionJob, job_id)
    if refreshed is None:
        raise HTTPException(status_code=500, detail="The conversion job could not be loaded.")
    return JobOut.model_validate(refreshed)


@router.post("/tools/{tool}/convert", response_model=JobOut, status_code=200)
async def convert_with_tool(
    tool: str,
    files: list[UploadFile] = File(..., description="Files to process, in the desired order"),
    options: str = Form("{}", description="JSON-encoded tool options"),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> JobOut:
    """Upload files and run a conversion. Small jobs finish inline; long jobs use Celery when enabled."""
    return await _convert(tool, files, options, user, db)


@router.post("/convert/{tool}", response_model=JobOut, status_code=200, include_in_schema=False)
async def convert_alias(
    tool: str,
    files: list[UploadFile] = File(...),
    options: str = Form("{}"),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> JobOut:
    return await _convert(tool, files, options, user, db)
