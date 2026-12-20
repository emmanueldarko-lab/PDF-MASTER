"""Job status, job listing and result download endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import client_ip, ensure_job_access, get_current_user, get_optional_user
from app.database.session import get_db
from app.models import ConversionJob, Document, DownloadRecord, UsageRecord, User
from app.processors.registry import normalize_tool_slug
from app.schemas import JobListOut, JobOut
from app.storage import StorageError, get_storage
from app.utils.filenames import content_disposition

router = APIRouter(prefix="/jobs", tags=["Jobs"])


@router.get("", response_model=JobListOut)
def list_jobs(
    status: str | None = Query(default=None, max_length=20),
    tool: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobListOut:
    filters = [ConversionJob.user_id == current_user.id]
    if status:
        filters.append(ConversionJob.status == status)
    if tool:
        filters.append(ConversionJob.tool == normalize_tool_slug(tool))
    total = int(db.execute(select(func.count(ConversionJob.id)).where(*filters)).scalar_one() or 0)
    query = (
        select(ConversionJob)
        .where(*filters)
        .options(
            selectinload(ConversionJob.history),
            joinedload(ConversionJob.result_document),
            joinedload(ConversionJob.document),
        )
        .order_by(ConversionJob.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    jobs = db.execute(query).scalars().unique().all()
    return JobListOut(items=[JobOut.model_validate(job) for job in jobs], total=total, limit=limit, offset=offset)


@router.get("/{job_id}", response_model=JobOut)
def get_job(
    job_id: uuid.UUID,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> JobOut:
    job = db.get(ConversionJob, job_id)
    job = ensure_job_access(job, user)
    return JobOut.model_validate(job)


@router.get("/{job_id}/download")
def download_result(
    job_id: uuid.UUID,
    request: Request,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> Response:
    job = db.get(ConversionJob, job_id)
    job = ensure_job_access(job, user)
    if job.status != "completed":
        if job.status == "failed":
            raise HTTPException(status_code=409, detail="This conversion failed, so there is no file to download.")
        raise HTTPException(status_code=409, detail="This conversion is still being processed. Try again shortly.")
    result_doc: Document | None = job.result_document
    if result_doc is None or not job.is_downloadable:
        raise HTTPException(status_code=410, detail="This result has expired and is no longer available. Convert the file again.")

    try:
        payload = get_storage().get(result_doc.stored_key)
    except StorageError as exc:
        raise HTTPException(status_code=410, detail="The converted file is no longer available. Please convert it again.") from exc

    db.add(
        DownloadRecord(
            job_id=job.id,
            user_id=job.user_id,
            ip_address=client_ip(request),
            user_agent=(request.headers.get("user-agent") or "")[:255],
        )
    )
    db.add(
        UsageRecord(
            user_id=job.user_id,
            action="download",
            tool=job.tool,
            bytes_processed=int(result_doc.size_bytes),
        )
    )
    db.commit()

    headers = {
        "Content-Disposition": content_disposition(result_doc.original_filename),
        "Content-Length": str(len(payload)),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
    }
    return Response(content=payload, media_type=result_doc.mime_type, headers=headers)
