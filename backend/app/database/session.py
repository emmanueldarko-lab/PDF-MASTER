"""SQLAlchemy engine, session factory and FastAPI dependency."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import BACKEND_DIR, get_settings

_settings = get_settings()
_url = _settings.sqlalchemy_database_url

if _url.startswith("sqlite"):
    # Make sure the default SQLite directory exists before connecting.
    db_file = _url.removeprefix("sqlite:///")
    if db_file and not db_file.startswith(":memory:"):
        Path(db_file).parent.mkdir(parents=True, exist_ok=True)
    _engine = create_engine(
        _url,
        connect_args={"check_same_thread": False},
        pool_pre_ping=True,
        echo=_settings.db_echo,
    )
else:
    _engine = create_engine(
        _url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        pool_recycle=1800,
        echo=_settings.db_echo,
    )

SessionLocal = sessionmaker(bind=_engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_engine():
    return _engine


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


__all__ = ["BACKEND_DIR", "SessionLocal", "engine", "get_db", "get_engine"]

engine = _engine
