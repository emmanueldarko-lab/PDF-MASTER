"""Public subscription plan listing."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import SubscriptionPlan
from app.schemas import PlanOut

router = APIRouter(prefix="/plans", tags=["Plans"])


@router.get("", response_model=list[PlanOut])
def list_plans(db: Session = Depends(get_db)) -> list[SubscriptionPlan]:
    return list(
        db.execute(
            select(SubscriptionPlan)
            .where(SubscriptionPlan.is_active.is_(True))
            .order_by(SubscriptionPlan.sort_order.asc(), SubscriptionPlan.price_cents.asc())
        )
        .scalars()
        .all()
    )
