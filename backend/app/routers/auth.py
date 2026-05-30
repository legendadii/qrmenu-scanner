"""
Auth router — login, logout, password change.

POST /api/auth/login          → returns JWT token
POST /api/auth/logout         → client discards token (stateless)
PATCH /api/auth/password      → owner changes own password
GET  /api/auth/me             → returns current user info
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserRole
from app.auth import (
    verify_password, hash_password,
    create_token, get_current_user, require_owner,
)

router = APIRouter(prefix="/auth", tags=["auth"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class LoginIn(BaseModel):
    username:  str
    password:  str
    slug:      str        # restaurant slug — identifies which restaurant


class PasswordChangeIn(BaseModel):
    current_password: str
    new_password:     str


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/login")
def login(payload: LoginIn, db: Session = Depends(get_db)):
    """
    Authenticate a staff member.
    Returns a JWT token valid for 24h (owner) or 12h (chef).
    Frontend stores token in localStorage and sends as Bearer header.
    """
    from app.models import Restaurant
    restaurant = db.query(Restaurant).filter_by(slug=payload.slug, is_active=True).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    user = (
        db.query(User)
        .filter_by(restaurant_id=restaurant.id, username=payload.username, is_active=True)
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    # Load relationship so create_token can read slug
    user.restaurant = restaurant

    return {
        "access_token": create_token(user, restaurant.slug),
        "token_type":   "bearer",
        "role":         user.role.value,
        "slug":         restaurant.slug,
        "restaurant":   restaurant.name,
    }


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    """Return current logged-in user info. Used by frontend on page load."""
    return {
        "id":            user.id,
        "username":      user.username,
        "role":          user.role.value,
        "restaurant_id": user.restaurant_id,
    }


@router.patch("/password")
def change_password(
    payload: PasswordChangeIn,
    user:    User    = Depends(get_current_user),
    db:      Session = Depends(get_db),
):
    """
    Owner or chef changes their own password.
    Requires current password for verification — prevents token theft escalation.
    """
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if len(payload.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters")

    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
