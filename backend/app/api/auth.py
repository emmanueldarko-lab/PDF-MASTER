"""Authentication endpoints: register, login, refresh, logout and current user."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models import User
from app.schemas import (
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
)
from app.services.auth import (
    AuthError,
    authenticate_user,
    issue_token_pair,
    refresh_token_pair,
    register_user,
    revoke_refresh_token,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _auth_http(exc: AuthError) -> HTTPException:
    return HTTPException(
        status_code=exc.status_code,
        detail=exc.message,
        headers={"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> dict:
    """Create an account and return an access/refresh token pair."""
    try:
        user = register_user(db, payload.email, payload.password, payload.full_name)
        return issue_token_pair(db, user)
    except AuthError as exc:
        raise _auth_http(exc) from exc


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> dict:
    try:
        user = authenticate_user(db, payload.email, payload.password)
        return issue_token_pair(db, user)
    except AuthError as exc:
        raise _auth_http(exc) from exc


@router.post("/refresh", response_model=TokenResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)) -> dict:
    """Rotate a refresh token. The previous refresh token is revoked immediately."""
    try:
        return refresh_token_pair(db, payload.refresh_token)
    except AuthError as exc:
        raise _auth_http(exc) from exc


@router.post("/logout", response_model=MessageResponse)
def logout(payload: LogoutRequest, db: Session = Depends(get_db)) -> MessageResponse:
    revoke_refresh_token(db, payload.refresh_token)
    return MessageResponse(message="Signed out successfully.")


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> User:
    return current_user
