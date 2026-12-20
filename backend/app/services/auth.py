"""Authentication helpers: token issuance, refresh rotation and revocation."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    utcnow,
    verify_password,
)
from app.models import RefreshToken, User


class AuthError(Exception):
    def __init__(self, message: str, status_code: int = 401, code: str = "auth_error") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


def normalize_email(email: str) -> str:
    return email.strip().lower()


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.execute(select(User).where(User.email == normalize_email(email))).scalar_one_or_none()


def get_user_by_id(db: Session, user_id: str | uuid.UUID) -> User | None:
    try:
        uid = user_id if isinstance(user_id, uuid.UUID) else uuid.UUID(str(user_id))
    except (ValueError, AttributeError):
        return None
    return db.get(User, uid)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def issue_token_pair(db: Session, user: User) -> dict:
    settings = get_settings()
    access_token, access_expires = create_access_token(str(user.id))
    refresh_token, jti, refresh_expires = create_refresh_token(str(user.id))
    db.add(RefreshToken(user_id=user.id, jti=jti, expires_at=refresh_expires))
    db.commit()
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_expire_minutes * 60,
        "user": user,
    }


def register_user(db: Session, email: str, password: str, full_name: str) -> User:
    from app.services.plans import get_free_plan

    normalized = normalize_email(email)
    if get_user_by_email(db, normalized):
        raise AuthError("An account with this email already exists.", 409, "email_taken")
    user = User(
        email=normalized,
        password_hash=hash_password(password),
        full_name=full_name.strip(),
        plan_id=get_free_plan(db).id,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    user = get_user_by_email(db, email)
    if not user or not verify_password(password, user.password_hash):
        raise AuthError("Incorrect email or password.", 401, "invalid_credentials")
    if not user.is_active:
        raise AuthError("This account has been disabled.", 403, "account_disabled")
    user.last_login_at = utcnow()
    db.commit()
    db.refresh(user)
    return user


def refresh_token_pair(db: Session, refresh_token: str) -> dict:
    try:
        payload = decode_token(refresh_token, "refresh")
    except TokenError as exc:
        raise AuthError("Your session has expired. Please sign in again.", 401, "invalid_refresh") from exc
    jti = str(payload["jti"])
    user_id = str(payload["sub"])
    stored = db.execute(select(RefreshToken).where(RefreshToken.jti == jti)).scalar_one_or_none()
    if stored is None or stored.revoked_at is not None:
        raise AuthError("Your session is no longer valid. Please sign in again.", 401, "refresh_revoked")
    if str(stored.user_id) != user_id or _as_utc(stored.expires_at) <= datetime.now(timezone.utc):
        raise AuthError("Your session has expired. Please sign in again.", 401, "refresh_expired")
    user = get_user_by_id(db, user_id)
    if user is None or not user.is_active:
        raise AuthError("This account is not available.", 403, "account_disabled")
    stored.revoked_at = utcnow()
    db.commit()
    return issue_token_pair(db, user)


def revoke_refresh_token(db: Session, refresh_token: str) -> None:
    try:
        payload = decode_token(refresh_token, "refresh")
    except TokenError:
        return  # logging out with an expired token is already successful
    stored = db.execute(select(RefreshToken).where(RefreshToken.jti == str(payload["jti"]))).scalar_one_or_none()
    if stored is not None and stored.revoked_at is None:
        stored.revoked_at = utcnow()
        db.commit()


def revoke_all_user_tokens(db: Session, user_id: uuid.UUID) -> None:
    tokens = db.execute(
        select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
    ).scalars()
    now = utcnow()
    for token in tokens:
        token.revoked_at = now
    db.commit()


def user_from_access_token(db: Session, token: str) -> User:
    try:
        payload = decode_token(token, "access")
    except TokenError as exc:
        raise AuthError("Your session has expired or is invalid. Please sign in again.", 401, "invalid_token") from exc
    user = get_user_by_id(db, str(payload["sub"]))
    if user is None:
        raise AuthError("This account no longer exists.", 401, "invalid_token")
    if not user.is_active:
        raise AuthError("This account has been disabled.", 403, "account_disabled")
    return user
