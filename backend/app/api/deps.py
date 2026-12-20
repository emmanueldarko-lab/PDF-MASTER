"""FastAPI dependencies for authentication, client info and job authorization."""

from __future__ import annotations

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.net import resolve_client_ip
from app.database.session import get_db
from app.models import ConversionJob, User
from app.services.auth import AuthError, user_from_access_token

bearer_scheme = HTTPBearer(auto_error=False, description="JWT access token")


def _credentials_error(exc: AuthError) -> HTTPException:
    return HTTPException(
        status_code=exc.status_code,
        detail=exc.message,
        headers={"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None,
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sign in to access this resource.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        return user_from_access_token(db, credentials.credentials)
    except AuthError as exc:
        raise _credentials_error(exc) from exc


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    if credentials is None:
        return None
    if credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        return user_from_access_token(db, credentials.credentials)
    except AuthError as exc:
        raise _credentials_error(exc) from exc


def ensure_job_access(job: ConversionJob | None, user: User | None) -> ConversionJob:
    """Owner-only for authenticated jobs; anonymous jobs use their unguessable UUID as capability."""
    if job is None:
        raise HTTPException(status_code=404, detail="Conversion not found.")
    if job.user_id is None:
        return job
    if user is None or user.id != job.user_id:
        # Do not reveal whether another user's job exists.
        raise HTTPException(status_code=404, detail="Conversion not found.")
    return job


def client_ip(request: Request) -> str:
    peer = request.client.host if request.client else None
    return resolve_client_ip(
        peer,
        request.headers.get("x-forwarded-for", ""),
        request.headers.get("x-real-ip", ""),
    )
