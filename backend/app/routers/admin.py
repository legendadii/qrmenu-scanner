"""
Admin router — protected by ADMIN_API_KEY header (your internal key).
Used by you (the consultant) to set up new restaurants, generate QR codes,
and perform emergency operations like password resets.

POST   /api/admin/restaurants               → create restaurant + seed menu + users
GET    /api/admin/restaurants               → list all restaurants
GET    /api/admin/{slug}/qr                 → download QR code PNG
DELETE /api/admin/{slug}                    → deactivate restaurant
PATCH  /api/admin/{slug}/users/{user_id}/reset-password → emergency password reset
"""

import io
import os
import secrets

import qrcode
from fastapi import APIRouter, Depends, HTTPException, Header
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, Any

from app.database import get_db
from app.models import Restaurant, Category, MenuItem, User, UserRole, SpecialOffer
from app.auth import hash_password

router = APIRouter(prefix="/admin", tags=["admin"])

ADMIN_KEY = os.getenv("ADMIN_API_KEY", "dev-secret-change-this")


def require_admin(x_api_key: str = Header(...)):
    """Validate admin API key. Used for all admin endpoints."""
    if x_api_key != ADMIN_KEY:
        raise HTTPException(status_code=401, detail="Invalid admin API key")


# ── Schemas ───────────────────────────────────────────────────────────────────

class MenuItemSeedIn(BaseModel):
    name:           str
    description:    Optional[str] = None
    price:          float
    is_veg:         bool = True
    is_jain:        bool = False
    is_halal:       bool = True
    prep_time_mins: Optional[int] = None
    image_url:      Optional[str] = None
    variants:       Optional[Any] = None
    display_order:  int = 0


class CategorySeedIn(BaseModel):
    name:          str
    display_order: int = 0
    items:         list[MenuItemSeedIn] = []


class UserSeedIn(BaseModel):
    username: str
    password: str
    role:     str = "owner"   # "owner" | "chef"


class RestaurantCreateIn(BaseModel):
    slug:              str
    name:              str
    logo_url:          Optional[str] = None
    primary_color:     Optional[str] = "#E63946"
    whatsapp_number:   Optional[str] = None
    google_review_url: Optional[str] = None
    chef_pick:         Optional[str] = None
    wait_time_mins:    Optional[int] = None
    loyalty_threshold: int = 5
    loyalty_reward:    Optional[str] = None
    address:           Optional[str] = None
    phone:             Optional[str] = None
    opening_hours:     Optional[str] = None
    categories:        list[CategorySeedIn] = []
    users:             list[UserSeedIn] = []  # owner + chefs


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/restaurants", dependencies=[Depends(require_admin)], status_code=201)
def create_restaurant(payload: RestaurantCreateIn, db: Session = Depends(get_db)):
    """
    Create a new restaurant with full menu and staff accounts.
    This is the 2-minute cold-email demo setup workflow.
    Run once per restaurant at onboarding.
    """
    if db.query(Restaurant).filter_by(slug=payload.slug).first():
        raise HTTPException(status_code=409, detail=f"Slug '{payload.slug}' already taken")

    if not payload.users:
        raise HTTPException(status_code=400, detail="At least one user (owner) required")

    restaurant = Restaurant(
        slug=payload.slug,
        owner_token=secrets.token_hex(4),   # 8-char unguessable token
        name=payload.name,
        logo_url=payload.logo_url,
        primary_color=payload.primary_color or "#E63946",
        whatsapp_number=payload.whatsapp_number,
        google_review_url=payload.google_review_url,
        chef_pick=payload.chef_pick,
        wait_time_mins=payload.wait_time_mins,
        loyalty_threshold=payload.loyalty_threshold,
        loyalty_reward=payload.loyalty_reward,
        address=payload.address,
        phone=payload.phone,
        opening_hours=payload.opening_hours,
    )
    db.add(restaurant)
    db.flush()

    # Create categories and menu items
    for ci, cat_data in enumerate(payload.categories):
        cat = Category(
            restaurant_id=restaurant.id,
            name=cat_data.name,
            display_order=cat_data.display_order or ci,
        )
        db.add(cat)
        db.flush()
        for ii, item_data in enumerate(cat_data.items):
            db.add(MenuItem(
                restaurant_id=restaurant.id,
                category_id=cat.id,
                name=item_data.name,
                description=item_data.description,
                price=item_data.price,
                is_veg=item_data.is_veg,
                is_jain=item_data.is_jain,
                is_halal=item_data.is_halal,
                prep_time_mins=item_data.prep_time_mins,
                image_url=item_data.image_url,
                variants=item_data.variants,
                display_order=item_data.display_order or ii,
            ))

    # Create staff accounts
    for user_data in payload.users:
        try:
            role = UserRole(user_data.role)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid role: {user_data.role}")
        db.add(User(
            restaurant_id=restaurant.id,
            username=user_data.username,
            password_hash=hash_password(user_data.password),
            role=role,
        ))

    db.commit()

    return {
        "slug":        restaurant.slug,
        "owner_token": restaurant.owner_token,
        "login_url":   f"/kitchen  →  slug={restaurant.slug}",
        "message":     "Restaurant created. Share credentials with owner/chef.",
    }


@router.get("/restaurants", dependencies=[Depends(require_admin)])
def list_restaurants(db: Session = Depends(get_db)):
    """List all restaurants — admin overview."""
    return [
        {
            "id":        r.id,
            "slug":      r.slug,
            "name":      r.name,
            "is_active": r.is_active,
            "created_at":r.created_at,
        }
        for r in db.query(Restaurant).order_by(Restaurant.created_at.desc()).all()
    ]


@router.get("/{slug}/qr", dependencies=[Depends(require_admin)])
def generate_qr(
    slug:     str,
    base_url: str = "https://your-app.onrender.com",
    db:       Session = Depends(get_db),
):
    """
    Generate a print-ready QR code PNG for the customer menu URL.
    Download and send to print shop — ₹2-5 per print.
    WARNING: If you change the slug or domain after printing, all QRs break.
    """
    restaurant = db.query(Restaurant).filter_by(slug=slug).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    url = f"{base_url}/menu/{slug}"
    qr  = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename={slug}_qr.png"},
    )


@router.patch(
    "/{slug}/users/{user_id}/reset-password",
    dependencies=[Depends(require_admin)],
)
def emergency_reset_password(
    slug:    str,
    user_id: int,
    payload: dict,
    db:      Session = Depends(get_db),
):
    """
    Emergency password reset — use when owner is locked out.
    Payload: {"new_password": "newpass123"}
    Normally owner uses PATCH /api/auth/password with their current password.
    This bypasses that check — admin eyes only.
    """
    restaurant = db.query(Restaurant).filter_by(slug=slug).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    user = db.query(User).filter_by(id=user_id, restaurant_id=restaurant.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    new_password = payload.get("new_password", "")
    if len(new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    user.password_hash = hash_password(new_password)
    db.commit()
    return {"message": f"Password reset for user '{user.username}'"}


@router.delete("/{slug}", dependencies=[Depends(require_admin)])
def deactivate_restaurant(slug: str, db: Session = Depends(get_db)):
    """Soft-delete a restaurant. Data preserved, menus go offline."""
    restaurant = db.query(Restaurant).filter_by(slug=slug).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    restaurant.is_active = False
    db.commit()
    return {"message": f"'{restaurant.name}' deactivated"}
