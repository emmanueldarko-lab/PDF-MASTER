"""Celery application and tasks. Start workers only when USE_CELERY=true."""

from __future__ import annotations

from celery import Celery
from celery.schedules import crontab

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "pdf_master",
    broker=settings.celery_broker or "memory://",
    backend=settings.celery_backend or "cache+memory://",
)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_soft_time_limit=settings.conversion_timeout_seconds,
    task_time_limit=settings.conversion_timeout_seconds + 30,
    broker_connection_retry_on_startup=True,
    result_expires=3600,
    beat_schedule={
        "cleanup-expired-files-hourly": {
            "task": "pdfmaster.cleanup",
            "schedule": crontab(minute=17),
        }
    },
)


@celery_app.task(name="pdfmaster.process_job", bind=True, max_retries=0)
def process_job_task(self, job_id: str) -> str:  # noqa: ANN001
    from app.services.jobs import run_job

    run_job(job_id)
    return job_id


@celery_app.task(name="pdfmaster.cleanup")
def cleanup_task() -> dict[str, int]:
    from app.services.cleanup import cleanup_expired

    return cleanup_expired()
