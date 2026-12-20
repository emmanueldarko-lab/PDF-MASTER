"""Conversion history for the signed-in user."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models import ConversionHistory, ConversionJob, User
from app.processors.registry import normalize_tool_slug
from app.schemas import HistoryListOut, HistoryOut

router = APIRouter(prefix="/history", tags=["History"])


@router.get("", response_model=HistoryListOut)
def list_history(
    status: str | None = Query(default=None, max_length=20),
    tool: str | None = Query(default=None, max_length=40),
    search: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HistoryListOut:
    filters = [ConversionHistory.user_id == current_user.id]
    if status:
        filters.append(ConversionHistory.status == status)
    if tool:
        filters.append(ConversionHistory.tool == normalize_tool_slug(tool))
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                ConversionHistory.input_filename.ilike(term),
                ConversionHistory.output_filename.ilike(term),
            )
        )
    total = int(db.execute(select(func.count(ConversionHistory.id)).where(*filters)).scalar_one() or 0)
    query = (
        select(ConversionHistory)
        .where(*filters)
        .options(
            selectinload(ConversionHistory.job).joinedload(ConversionJob.result_document),
            joinedload(ConversionHistory.user),
        )
        .order_by(ConversionHistory.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    rows = db.execute(query).scalars().unique().all()
    return HistoryListOut(
        items=[HistoryOut.model_validate(row) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
    )
