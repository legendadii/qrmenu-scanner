"""
Authentication utilities using bcrypt directly (no passlib wrapper).
JWT tokens for kitchen and owner dashboard access.
"""

import os
import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserRole

SECRET_KEY = os.getenv("JWT_SECRET", "change-this-in-production-use-32-char-random-string")
ALGORITHM  = "HS256"

TOKEN_EXPIRY = {
    UserRole.owner: timedelta(hours=24),
    UserRole.chef:  timedelta(hours=12),
}

bearer = HTTPBearer(auto_error=False)


def hash_password(plain: str) -> str:
    """Hash a plaintext password with bcrypt. Never store plaintext."""
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    """Check plaintext against stored bcrypt hash."""
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_token(user: User, slug: str) -> str:
    """Create a signed JWT. Payload has everything needed without extra DB lookup."""
    expiry = datetime.now(timezone.utc) + TOKEN_EXPIRY[user.role]
    return jwt.encode(
        {
            "sub":           str(user.id),
            "restaurant_id": user.restaurant_id,
            "role":          user.role.value,
            "slug":          slug,
            "exp":           expiry,
        },
        SECRET_KEY,
        algorithm=ALGORITHM,
    )


def decode_token(token: str) -> dict:
    """Decode and validate JWT. Raises 401 on invalid/expired."""
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    """FastAPI dependency — validates JWT and returns the User object."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_token(credentials.credentials)
    user    = db.query(User).filter_by(id=int(payload["sub"]), is_active=True).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


def require_owner(user: User = Depends(get_current_user)) -> User:
    """Dependency — enforces owner role."""
    if user.role != UserRole.owner:
        raise HTTPException(status_code=403, detail="Owner access required")
    return user


def require_chef_or_owner(user: User = Depends(get_current_user)) -> User:
    """Dependency — allows both chef and owner (kitchen screen)."""
    if user.role not in (UserRole.chef, UserRole.owner):
        raise HTTPException(status_code=403, detail="Staff access required")
    return user
