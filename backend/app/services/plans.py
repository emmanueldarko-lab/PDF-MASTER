"""Subscription plan definitions and seed helpers."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import SubscriptionPlan

DEFAULT_PLANS: list[dict] = [
    {
        "slug": "free",
        "name": "Free",
        "description": "Everything you need for occasional PDF work, at no cost.",
        "price_cents": 0,
        "currency": "USD",
        "monthly_conversion_limit": 25,
        "max_file_size_mb": 50,
        "features": [
            "All 12 PDF tools",
            "Files up to 50 MB",
            "25 conversions per month",
            "Results kept for 24 hours",
            "No watermarks",
        ],
        "sort_order": 1,
    },
    {
        "slug": "pro",
        "name": "Pro",
        "description": "For professionals who handle larger documents every day.",
        "price_cents": 1200,
        "currency": "USD",
        "monthly_conversion_limit": 1000,
        "max_file_size_mb": 100,
        "features": [
            "Everything in Free",
            "Files up to 100 MB",
            "1,000 conversions per month",
            "Priority processing",
            "Email support",
        ],
        "sort_order": 2,
    },
    {
        "slug": "business",
        "name": "Business",
        "description": "High-volume document processing for teams and organizations.",
        "price_cents": 3900,
        "currency": "USD",
        "monthly_conversion_limit": 10000,
        "max_file_size_mb": 100,
        "features": [
            "Everything in Pro",
            "10,000 conversions per month",
            "Highest processing priority",
            "Centralized billing",
            "Priority support",
        ],
        "sort_order": 3,
    },
]


def seed_plans(db: Session) -> None:
    """Insert any missing default plans. Existing plans are left untouched."""
    existing = {slug for (slug,) in db.execute(select(SubscriptionPlan.slug)).all()}
    changed = False
    for item in DEFAULT_PLANS:
        if item["slug"] not in existing:
            db.add(SubscriptionPlan(**item))
            changed = True
    if changed:
        db.commit()


def get_free_plan(db: Session) -> SubscriptionPlan:
    plan = db.execute(select(SubscriptionPlan).where(SubscriptionPlan.slug == "free")).scalar_one_or_none()
    if plan is None:
        seed_plans(db)
        plan = db.execute(select(SubscriptionPlan).where(SubscriptionPlan.slug == "free")).scalar_one()
    return plan
