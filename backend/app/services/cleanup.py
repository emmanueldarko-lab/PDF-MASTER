"""Remove expired temporary documents, orphaned objects and stale refresh tokens."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import SessionLocal
from app.models import ConversionJob, Document, RefreshToken
from app.storage import get_storage

logger = logging.getLogger("pdfmaster.cleanup")


def cleanup_expired(db: Session | None = None) -> dict[str, int]:
    settings = get_settings()
    owns_session = db is None
    session = db or SessionLocal()
    documents_removed = 0
    objects_removed = 0
    tokens_removed = 0
    try:
        now = datetime.now(timezone.utc)
        storage = get_storage(settings)
        expired = session.execute(select(Document).where(Document.expires_at < now)).scalars().all()
        if expired:
            ids = [doc.id for doc in expired]
            session.execute(
                update(ConversionJob).where(ConversionJob.document_id.in_(ids)).values(document_id=None)
            )
            session.execute(
                update(ConversionJob)
                .where(ConversionJob.result_document_id.in_(ids))
                .values(result_document_id=None)
            )
            for doc in expired:
                try:
                    storage.delete(doc.stored_key)
                    objects_removed += 1
                except Exception as exc:  # pragma: no cover - storage specific
                    logger.warning("Could not remove object %s: %s", doc.stored_key, exc)
                session.delete(doc)
                documents_removed += 1
            session.flush()

        stale_cutoff = now - timedelta(days=30)
        stale_tokens = session.execute(
            select(RefreshToken).where(
                or_(
                    RefreshToken.expires_at < now,
                    RefreshToken.revoked_at < stale_cutoff,
                )
            )
        ).scalars().all()
        for token in stale_tokens:
            session.delete(token)
            tokens_removed += 1
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()
    return {
        "documents_removed": documents_removed,
        "objects_removed": objects_removed,
        "tokens_removed": tokens_removed,
    }
