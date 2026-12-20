"""Authenticated user account endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import hash_password, verify_password
from app.database.session import get_db
from app.models import User
from app.schemas import (
    PasswordChangeRequest,
    TokenResponse,
    UserOut,
    UserUpdateRequest,
)
from app.services.auth import (
    get_user_by_email,
    issue_token_pair,
    normalize_email,
    revoke_all_user_tokens,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserOut)
def get_profile(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.patch("/me", response_model=UserOut)
def update_profile(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name
    if payload.email is not None:
        new_email = normalize_email(payload.email)
        if new_email != current_user.email:
            existing = get_user_by_email(db, new_email)
            if existing is not None and existing.id != current_user.id:
                raise HTTPException(status_code=409, detail="An account with this email already exists.")
            current_user.email = new_email
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/password", response_model=TokenResponse)
def change_password(
    payload: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Your current password is incorrect.")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="Choose a new password that is different from your current one.")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    # Invalidate every existing session, then issue a fresh pair for this device.
    revoke_all_user_tokens(db, current_user.id)
    db.refresh(current_user)
    return issue_token_pair(db, current_user)
