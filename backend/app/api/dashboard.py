"""Dashboard summary for the signed-in user."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models import (
    ConversionHistory,
    ConversionJob,
    Document,
    DownloadRecord,
    User,
)
from app.schemas import DashboardOut, HistoryOut, PlanOut, ToolUsage
from app.services.jobs import monthly_conversion_count

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("", response_model=DashboardOut)
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardOut:
    history_filters = [ConversionHistory.user_id == current_user.id]

    def history_count(*extra) -> int:
        return int(
            db.execute(select(func.count(ConversionHistory.id)).where(*history_filters, *extra)).scalar_one() or 0
        )

    total = history_count()
    successful = history_count(ConversionHistory.status == "completed")
    failed = history_count(ConversionHistory.status == "failed")
    processing = int(
        db.execute(
            select(func.count(ConversionJob.id)).where(
                ConversionJob.user_id == current_user.id,
                ConversionJob.status.in_(["queued", "processing"]),
            )
        ).scalar_one()
        or 0
    )
    total_input = int(
        db.execute(select(func.coalesce(func.sum(ConversionHistory.input_size), 0)).where(*history_filters)).scalar_one()
        or 0
    )
    total_output = int(
        db.execute(select(func.coalesce(func.sum(ConversionHistory.output_size), 0)).where(*history_filters)).scalar_one()
        or 0
    )
    storage_used = int(
        db.execute(
            select(func.coalesce(func.sum(Document.size_bytes), 0)).where(Document.user_id == current_user.id)
        ).scalar_one()
        or 0
    )
    downloads = int(
        db.execute(select(func.count(DownloadRecord.id)).where(DownloadRecord.user_id == current_user.id)).scalar_one()
        or 0
    )

    recent_query = (
        select(ConversionHistory)
        .where(*history_filters)
        .options(selectinload(ConversionHistory.job).joinedload(ConversionJob.result_document))
        .order_by(ConversionHistory.created_at.desc())
        .limit(6)
    )
    recent_rows = db.execute(recent_query).scalars().unique().all()

    usage_rows = db.execute(
        select(ConversionHistory.tool, func.count(ConversionHistory.id))
        .where(*history_filters)
        .group_by(ConversionHistory.tool)
        .order_by(func.count(ConversionHistory.id).desc())
    ).all()

    plan = PlanOut.model_validate(current_user.plan) if current_user.plan else None
    monthly_limit = current_user.plan.monthly_conversion_limit if current_user.plan else None
    return DashboardOut(
        total_conversions=total,
        successful_conversions=successful,
        failed_conversions=failed,
        processing_conversions=processing,
        total_input_bytes=total_input,
        total_output_bytes=total_output,
        storage_used_bytes=storage_used,
        total_downloads=downloads,
        monthly_used=monthly_conversion_count(db, current_user.id),
        monthly_limit=monthly_limit,
        plan=plan,
        recent=[HistoryOut.model_validate(row) for row in recent_rows],
        tool_usage=[ToolUsage(tool=tool, count=int(count)) for tool, count in usage_rows],
    )
