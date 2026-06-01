"""
Kitchen/chef screen router — requires chef or owner JWT token.

GET   /api/kitchen/{slug}/orders                → live active orders feed (poll every 3s)
PATCH /api/kitchen/{slug}/orders/{id}/status    → advance order status
PATCH /api/kitchen/{slug}/items/{id}/availability → mark item sold out / available
PATCH /api/kitchen/{slug}/settings              → update chef's pick + wait time
"""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload
from typing import Optional

from app.database import get_db
from app.models import Restaurant, Order, OrderItem, OrderStatus, MenuItem
from app.auth import require_chef_or_owner, User

router = APIRouter(tags=["kitchen"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class StatusUpdateIn(BaseModel):
    status: OrderStatus


class AvailabilityUpdateIn(BaseModel):
    is_available: bool


class KitchenSettingsIn(BaseModel):
    chef_pick:     Optional[str] = None   # None = clear the chef's pick
    wait_time_mins: Optional[int] = None  # None = kitchen not busy, 0 also clears it


# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_own_restaurant(slug: str, user: User, db: Session) -> Restaurant:
    """Ensure the authenticated user belongs to the restaurant they're accessing."""
    restaurant = db.query(Restaurant).filter_by(slug=slug, is_active=True).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    if restaurant.id != user.restaurant_id:
        raise HTTPException(status_code=403, detail="Access denied")
    return restaurant


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/kitchen/{slug}/orders")
def live_orders(
    slug: str,
    user: User    = Depends(require_chef_or_owner),
    db:   Session = Depends(get_db),
):
    """
    Returns all active orders (pending, confirmed, preparing, ready).
    Called every 3 seconds by the kitchen screen.
    Includes age_seconds so the frontend can colour the timer.
    Completed orders excluded — they appear in owner history tab.
    Does NOT include customer WhatsApp — chef doesn't need it.
    """
    restaurant = _get_own_restaurant(slug, user, db)

    active = [
        OrderStatus.pending,
        OrderStatus.confirmed,
        OrderStatus.preparing,
        OrderStatus.ready,
    ]

    orders = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(
            Order.restaurant_id == restaurant.id,
            Order.status.in_(active),
        )
        .order_by(Order.created_at.asc())
        .all()
    )

    now = datetime.now(timezone.utc)
    result = []
    for o in orders:
        created = o.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        result.append({
            "id":           o.id,
            "table_number": o.table_number,
            "status":       o.status,
            "total_amount": o.total_amount,
            "source":       o.source,
            "age_seconds":  int((now - created).total_seconds()),
            "items": [
                {
                    "name":             oi.name,
                    "price":            oi.price,
                    "quantity":         oi.quantity,
                    "variant_selection":oi.variant_selection,
                    # WhatsApp NOT included here intentionally
                }
                for oi in o.items
            ],
            "created_at": o.created_at,
        })
    return result


@router.patch("/kitchen/{slug}/orders/{order_id}/status")
def update_order_status(
    slug:     str,
    order_id: int,
    payload:  StatusUpdateIn,
    user:     User    = Depends(require_chef_or_owner),
    db:       Session = Depends(get_db),
):
    """
    Advance an order through the status flow.
    Flow: pending → confirmed → preparing → ready → completed
    Completed orders stop appearing in the kitchen feed.
    They still appear in owner order history.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    order = db.query(Order).filter_by(id=order_id, restaurant_id=restaurant.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.status = payload.status
    if payload.status == OrderStatus.completed:
        order.completed_at = datetime.now(timezone.utc)
    db.commit()
    return {"id": order.id, "status": order.status}


@router.patch("/kitchen/{slug}/items/{item_id}/availability")
def update_item_availability(
    slug:    str,
    item_id: int,
    payload: AvailabilityUpdateIn,
    user:    User    = Depends(require_chef_or_owner),
    db:      Session = Depends(get_db),
):
    """
    Chef marks an item as sold out or available again.
    This updates the customer menu in real time — next menu poll returns updated availability.
    SINGLE SOURCE OF TRUTH — one change here reflects everywhere.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    item = db.query(MenuItem).filter_by(id=item_id, restaurant_id=restaurant.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    item.is_available = payload.is_available
    db.commit()
    return {"id": item_id, "name": item.name, "is_available": item.is_available}


@router.patch("/kitchen/{slug}/settings")
def update_kitchen_settings(
    slug:    str,
    payload: KitchenSettingsIn,
    user:    User    = Depends(require_chef_or_owner),
    db:      Session = Depends(get_db),
):
    """
    Update chef's pick text and/or kitchen wait time.
    Both values show as banners on the customer menu immediately.
    Set chef_pick to empty string or None to clear it.
    Set wait_time_mins to 0 or None to mark kitchen as not busy.
    """
    restaurant = _get_own_restaurant(slug, user, db)

    if payload.chef_pick is not None:
        restaurant.chef_pick = payload.chef_pick.strip() or None
    if payload.wait_time_mins is not None:
        restaurant.wait_time_mins = payload.wait_time_mins if payload.wait_time_mins > 0 else None

    db.commit()
    return {
        "chef_pick":      restaurant.chef_pick,
        "wait_time_mins": restaurant.wait_time_mins,
    }
