"""Conversion job orchestration: inputs, processing, results, history and usage."""

from __future__ import annotations

import hashlib
import logging
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import SessionLocal
from app.models import ConversionHistory, ConversionJob, Document, UsageRecord, User
from app.processors.base import InputFile, ProcessContext, ProcessResult, ProcessingError
from app.processors.registry import get_tool
from app.storage import get_storage

logger = logging.getLogger("pdfmaster.jobs")

_MIME_EXTENSIONS = {
    "application/pdf": ".pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "application/zip": ".zip",
    "text/plain; charset=utf-8": ".txt",
}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def month_start_utc() -> datetime:
    now = _utcnow()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def monthly_conversion_count(db: Session, user_id: uuid.UUID) -> int:
    value = db.execute(
        select(func.count(UsageRecord.id)).where(
            UsageRecord.user_id == user_id,
            UsageRecord.action == "conversion",
            UsageRecord.created_at >= month_start_utc(),
        )
    ).scalar_one()
    return int(value or 0)


def check_plan_limit(db: Session, user: User | None) -> None:
    if user is None:
        return
    plan = user.plan
    if plan is None or plan.monthly_conversion_limit is None:
        return
    used = monthly_conversion_count(db, user.id)
    if used >= plan.monthly_conversion_limit:
        raise ProcessingError(
            f"You have reached your {plan.name} plan limit of {plan.monthly_conversion_limit} conversions this month. "
            "Choose a higher plan to continue.",
            "plan_limit_reached",
            402,
        )


def create_document_record(
    db: Session,
    *,
    user_id: uuid.UUID | None,
    filename: str,
    data: bytes,
    mime_type: str,
    kind: str,
    page_count: int | None,
) -> Document:
    settings = get_settings()
    storage = get_storage(settings)
    doc_id = uuid.uuid4()
    extension = {
        "application/pdf": ".pdf",
        "image/jpeg": ".jpg",
        "image/png": ".png",
    }.get(mime_type, "")
    folder = "uploads" if kind == "upload" else "results"
    key = f"{folder}/{doc_id.hex}{extension}"
    storage.put(key, data, mime_type)
    record = Document(
        id=doc_id,
        user_id=user_id,
        original_filename=filename,
        stored_key=key,
        mime_type=mime_type,
        size_bytes=len(data),
        page_count=page_count,
        sha256=hashlib.sha256(data).hexdigest(),
        kind=kind,
        expires_at=_utcnow() + timedelta(hours=settings.file_retention_hours),
    )
    db.add(record)
    db.flush()
    return record


def create_job(
    db: Session,
    *,
    user: User | None,
    tool: str,
    inputs: list[InputFile],
    options: dict,
) -> ConversionJob:
    settings = get_settings()
    spec = get_tool(tool)
    check_plan_limit(db, user)
    documents: list[Document] = []
    for item in inputs:
        mime = item.content_type if item.content_type in {"application/pdf", "image/jpeg", "image/png"} else (
            "application/pdf" if spec.accept == "pdf" else "image/png"
        )
        documents.append(
            create_document_record(
                db,
                user_id=user.id if user else None,
                filename=item.filename,
                data=item.data,
                mime_type=mime,
                kind="upload",
                page_count=item.page_count if spec.accept == "pdf" else None,
            )
        )
    job = ConversionJob(
        user_id=user.id if user else None,
        document_id=documents[0].id,
        tool=spec.slug,
        status="queued",
        progress=0,
        options=options or {},
        input_document_ids=[str(doc.id) for doc in documents],
        result_metadata={},
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def enqueue_or_run_job(job_id: uuid.UUID) -> None:
    """Dispatch to Celery when configured, otherwise process inline in the API process."""
    settings = get_settings()
    if settings.use_celery:
        try:
            from app.workers.celery_app import process_job_task

            process_job_task.delay(str(job_id))
            return
        except Exception:
            # If the broker is unreachable, still serve the user instead of losing the job.
            logger.exception("Could not enqueue job %s; processing inline instead", job_id)
    run_job(str(job_id))


def _fail_job(
    db: Session,
    job: ConversionJob,
    *,
    message: str,
    code: str,
    input_filename: str,
    input_size: int,
) -> None:
    job.status = "failed"
    job.error_message = message
    job.error_code = code
    job.completed_at = _utcnow()
    history = db.execute(select(ConversionHistory).where(ConversionHistory.job_id == job.id)).scalar_one_or_none()
    if history is None:
        history = ConversionHistory(
            user_id=job.user_id,
            job_id=job.id,
            tool=job.tool,
            input_filename=input_filename,
            output_filename=None,
            status="failed",
            input_size=input_size,
            output_size=0,
        )
        db.add(history)
    else:
        history.status = "failed"
        history.input_size = input_size
        history.output_size = 0
    db.add(UsageRecord(user_id=job.user_id, action="conversion", tool=job.tool, bytes_processed=input_size))
    db.commit()


def run_job(job_id: str) -> None:
    """Process a queued job. Safe to call from Celery workers or an API background call."""
    settings = get_settings()
    db = SessionLocal()
    try:
        job = db.get(ConversionJob, uuid.UUID(str(job_id)))
        if job is None:
            logger.warning("Job %s not found", job_id)
            return
        if job.status in {"completed", "failed"}:
            return
        job.status = "processing"
        job.progress = 5
        job.started_at = _utcnow()
        job.error_message = None
        job.error_code = None
        db.commit()

        started = time.perf_counter()
        input_ids = [uuid.UUID(str(value)) for value in (job.input_document_ids or [])]
        docs_by_id = {
            doc.id: doc
            for doc in db.execute(select(Document).where(Document.id.in_(input_ids))).scalars().all()
        } if input_ids else {}
        ordered_docs = [docs_by_id[i] for i in input_ids if i in docs_by_id]
        if not ordered_docs:
            _fail_job(
                db,
                job,
                message="The uploaded files are no longer available. Please upload them again.",
                code="input_missing",
                input_filename="",
                input_size=0,
            )
            return

        input_filename = ", ".join(doc.original_filename for doc in ordered_docs)
        if len(input_filename) > 255:
            input_filename = input_filename[:252] + "..."
        input_size = sum(int(doc.size_bytes) for doc in ordered_docs)

        try:
            storage = get_storage(settings)
            inputs: list[InputFile] = []
            for doc in ordered_docs:
                try:
                    data = storage.get(doc.stored_key)
                except Exception as exc:
                    raise ProcessingError(
                        "An uploaded file is no longer available. Please upload it again.",
                        "input_missing",
                        410,
                    ) from exc
                inputs.append(
                    InputFile(
                        filename=doc.original_filename,
                        data=data,
                        content_type=doc.mime_type,
                        page_count=doc.page_count or 0,
                    )
                )

            spec = get_tool(job.tool)
            last_progress = {"value": 5}

            def progress_callback(percent: int, _message: str = "") -> None:
                if percent <= last_progress["value"]:
                    return
                last_progress["value"] = percent
                try:
                    job.progress = percent
                    db.commit()
                except Exception:
                    db.rollback()

            ctx = ProcessContext(settings=settings, progress_cb=progress_callback)
            executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix=f"pdfmaster-{job.tool}")
            try:
                future = executor.submit(spec.handler, inputs, dict(job.options or {}), ctx)
                try:
                    result: ProcessResult = future.result(timeout=settings.conversion_timeout_seconds)
                except FutureTimeoutError as exc:
                    future.cancel()
                    raise ProcessingError(
                        "Processing took too long and was stopped. Try a smaller file or lower quality settings.",
                        "processing_timeout",
                        504,
                    ) from exc
            finally:
                executor.shutdown(wait=False, cancel_futures=True)

            if not isinstance(result, ProcessResult) or not result.data:
                raise ProcessingError("Processing finished without producing an output file.", "empty_output", 500)

            output_mime = result.content_type
            result_doc = create_document_record(
                db,
                user_id=job.user_id,
                filename=result.filename,
                data=result.data,
                mime_type=output_mime,
                kind="result",
                page_count=int(result.metadata.get("pages") or 0) or None,
            )
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            metadata = dict(result.metadata)
            metadata.update(
                {
                    "output_filename": result.filename,
                    "content_type": output_mime,
                    "input_size": input_size,
                    "output_size": len(result.data),
                }
            )
            job.result_document_id = result_doc.id
            job.result_metadata = metadata
            job.status = "completed"
            job.progress = 100
            job.processing_ms = elapsed_ms
            job.completed_at = _utcnow()
            history = ConversionHistory(
                user_id=job.user_id,
                job_id=job.id,
                tool=job.tool,
                input_filename=input_filename,
                output_filename=result.filename,
                status="completed",
                input_size=input_size,
                output_size=len(result.data),
            )
            db.add(history)
            db.add(UsageRecord(user_id=job.user_id, action="conversion", tool=job.tool, bytes_processed=input_size))
            db.commit()
        except ProcessingError as exc:
            db.rollback()
            job = db.get(ConversionJob, uuid.UUID(str(job_id)))
            if job is None:
                return
            _fail_job(
                db,
                job,
                message=exc.message,
                code=exc.code,
                input_filename=input_filename,
                input_size=input_size,
            )
        except Exception:
            logger.exception("Unexpected failure while processing job %s", job_id)
            db.rollback()
            job = db.get(ConversionJob, uuid.UUID(str(job_id)))
            if job is None:
                return
            _fail_job(
                db,
                job,
                message="Something went wrong while processing this file. Please try again.",
                code="processing_failed",
                input_filename=input_filename,
                input_size=input_size,
            )
    finally:
        db.close()


def process_job_sync(job_id: str) -> None:
    """Entry point used by tests and CLI to run a job in the current process."""
    run_job(job_id)
