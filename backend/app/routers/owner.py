"""
Owner dashboard router — requires owner JWT token.

GET   /api/owner/{slug}/analytics        → today stats, monthly, chart data, peak hours
GET   /api/owner/{slug}/orders           → order history with filters
GET   /api/owner/{slug}/customers        → CRM list
GET   /api/owner/{slug}/reviews/summary  → rating summary + Google funnel stats
GET   /api/owner/{slug}/menu             → full menu for management (same data, owner view)
POST  /api/owner/{slug}/menu/items       → add new menu item
PATCH /api/owner/{slug}/menu/items/{id}  → edit item (price, name, availability, image)
DELETE /api/owner/{slug}/menu/items/{id} → soft delete item
POST  /api/owner/{slug}/menu/categories  → add new category
PATCH /api/owner/{slug}/settings         → update restaurant profile
GET   /api/owner/{slug}/offers           → list all offers
POST  /api/owner/{slug}/offers           → create offer
PATCH /api/owner/{slug}/offers/{id}      → toggle or edit offer
DELETE /api/owner/{slug}/offers/{id}     → delete offer
GET   /api/owner/{slug}/revenue-sources  → dine_in/takeaway/delivery breakdown
"""

from datetime import datetime, timezone, timedelta
from typing import Optional, Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, extract
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    Restaurant, MenuItem, Category, Order, OrderItem,
    OrderStatus, OrderSource, Customer, Review, SpecialOffer,
)
from app.auth import require_owner, User

router = APIRouter(prefix="/owner", tags=["owner"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class MenuItemIn(BaseModel):
    name:          str
    description:   Optional[str] = None
    price:         float
    category_id:   int
    is_veg:        bool = True
    is_jain:       bool = False
    is_halal:      bool = True
    prep_time_mins:Optional[int] = None
    image_url:     Optional[str] = None
    variants:      Optional[Any] = None
    display_order: int = 0


class MenuItemUpdateIn(BaseModel):
    name:          Optional[str]   = None
    description:   Optional[str]   = None
    price:         Optional[float] = None
    category_id:   Optional[int]   = None
    is_veg:        Optional[bool]  = None
    is_jain:       Optional[bool]  = None
    is_halal:      Optional[bool]  = None
    prep_time_mins:Optional[int]   = None
    image_url:     Optional[str]   = None
    variants:      Optional[Any]   = None
    is_available:  Optional[bool]  = None
    display_order: Optional[int]   = None


class CategoryIn(BaseModel):
    name:          str
    display_order: int = 0


class RestaurantSettingsIn(BaseModel):
    name:              Optional[str] = None
    logo_url:          Optional[str] = None
    primary_color:     Optional[str] = None
    whatsapp_number:   Optional[str] = None
    google_review_url: Optional[str] = None
    loyalty_threshold: Optional[int] = None
    loyalty_reward:    Optional[str] = None
    address:           Optional[str] = None
    phone:             Optional[str] = None
    opening_hours:     Optional[str] = None
    chef_pick:         Optional[str] = None
    wait_time_mins:    Optional[int] = None


class OfferIn(BaseModel):
    label:         str = "OFFER"
    title:         str
    subtitle:      Optional[str] = None
    color:         str = "#D4A017"
    is_active:     bool = False
    display_order: int  = 0

class OfferUpdate(BaseModel):
    """Partial update — all fields optional so toggle-only calls work."""
    label:         Optional[str] = None
    title:         Optional[str] = None
    subtitle:      Optional[str] = None
    color:         Optional[str] = None
    is_active:     Optional[bool] = None
    display_order: Optional[int]  = None


# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_own_restaurant(slug: str, user: User, db: Session) -> Restaurant:
    """Verify owner is accessing their own restaurant."""
    restaurant = db.query(Restaurant).filter_by(slug=slug, is_active=True).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    if restaurant.id != user.restaurant_id:
        raise HTTPException(status_code=403, detail="Access denied")
    return restaurant


# ── Analytics ─────────────────────────────────────────────────────────────────

@router.get("/{slug}/analytics")
def get_analytics(
    slug: str,
    user: User    = Depends(require_owner),
    db:   Session = Depends(get_db),
):
    """
    All analytics data for the Overview tab.
    Returns: today's stats, month stats, 7-day revenue chart, top items, peak hours.
    Everything computed live from the orders table.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    rid        = restaurant.id
    now        = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    # ── Today stats ────────────────────────────────────────────────
    today_orders = (
        db.query(Order)
        .filter(Order.restaurant_id == rid, Order.created_at >= today_start)
        .all()
    )
    today_revenue  = sum(o.total_amount for o in today_orders)
    today_count    = len(today_orders)
    today_avg      = round(today_revenue / today_count, 2) if today_count else 0
    today_new_cust = (
        db.query(Customer)
        .filter(Customer.restaurant_id == rid, Customer.created_at >= today_start)
        .count()
    )

    # ── Month stats ────────────────────────────────────────────────
    month_orders = (
        db.query(Order)
        .filter(Order.restaurant_id == rid, Order.created_at >= month_start)
        .all()
    )
    month_revenue  = sum(o.total_amount for o in month_orders)
    month_count    = len(month_orders)
    total_customers= db.query(Customer).filter_by(restaurant_id=rid, is_junk=False).count()

    # ── Last 7 days revenue chart ──────────────────────────────────
    seven_days = []
    seven_labels = []
    for i in range(6, -1, -1):
        day_start = (today_start - timedelta(days=i))
        day_end   = day_start + timedelta(days=1)
        day_rev   = db.query(func.coalesce(func.sum(Order.total_amount), 0)).filter(
            Order.restaurant_id == rid,
            Order.created_at >= day_start,
            Order.created_at <  day_end,
        ).scalar() or 0
        seven_days.append(round(day_rev, 2))
        seven_labels.append("Today" if i == 0 else day_start.strftime("%a"))

    # ── Top 5 items (by order count today) ────────────────────────
    top_items_query = (
        db.query(
            OrderItem.name,
            func.sum(OrderItem.quantity).label("orders"),
            func.sum(OrderItem.price * OrderItem.quantity).label("revenue"),
        )
        .join(Order)
        .filter(Order.restaurant_id == rid, Order.created_at >= today_start)
        .group_by(OrderItem.name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(5)
        .all()
    )
    top_items = [
        {"name": row.name, "orders": int(row.orders), "revenue": round(row.revenue, 2)}
        for row in top_items_query
    ]

    # ── Peak hours (last 7 days, grouped by hour) ──────────────────
    peak_hours = []
    for hour in range(8, 22):   # 8am to 9pm
        count = (
            db.query(func.count(Order.id))
            .filter(
                Order.restaurant_id == rid,
                Order.created_at    >= (today_start - timedelta(days=7)),
                extract("hour", Order.created_at) == hour,
            )
            .scalar() or 0
        )
        peak_hours.append({"hour": f"{hour}{'am' if hour < 12 else 'pm'}", "count": count})

    return {
        "today": {
            "revenue":       round(today_revenue, 2),
            "orders":        today_count,
            "avg_order_value": today_avg,
            "new_customers": today_new_cust,
        },
        "month": {
            "revenue":        round(month_revenue, 2),
            "orders":         month_count,
            "total_customers":total_customers,
        },
        "chart": {
            "labels": seven_labels,
            "values": seven_days,
        },
        "top_items":  top_items,
        "peak_hours": peak_hours,
    }


@router.get("/{slug}/revenue-sources")
def revenue_sources(
    slug: str,
    user: User    = Depends(require_owner),
    db:   Session = Depends(get_db),
):
    """
    Revenue breakdown by order source — own channels + online platforms.
    Includes commission rates and net revenue for Zomato/Swiggy/District.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    now         = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    # Commission rates: 0 means direct (no commission)
    COMMISSION = {
        "dine_in":  0.00,
        "takeaway": 0.00,
        "delivery": 0.00,
        "zomato":   0.22,   # ~22% Zomato commission
        "swiggy":   0.25,   # ~25% Swiggy commission
        "district": 0.10,   # ~10% District booking fee
    }
    ICONS = {
        "dine_in": "🍽️", "takeaway": "🥡", "delivery": "🛵",
        "zomato": "🔴", "swiggy": "🟠", "district": "📅",
    }
    CATEGORIES = {
        "dine_in": "own", "takeaway": "own", "delivery": "own",
        "zomato": "platform", "swiggy": "platform", "district": "platform",
    }

    result = {}
    for source in OrderSource:
        rows = (
            db.query(Order)
            .filter(
                Order.restaurant_id == restaurant.id,
                Order.source        == source,
                Order.created_at    >= month_start,
            )
            .all()
        )
        gross   = round(sum(o.total_amount for o in rows), 2)
        comm    = COMMISSION.get(source.value, 0)
        net     = round(gross * (1 - comm), 2)
        result[source.value] = {
            "label":       source.value.replace("_", " ").title(),
            "icon":        ICONS.get(source.value, "📦"),
            "category":    CATEGORIES.get(source.value, "own"),
            "orders":      len(rows),
            "gross":       gross,
            "commission":  round(gross * comm, 2),
            "net":         net,
            "commission_pct": int(comm * 100),
        }
    return result


# ── Order history ──────────────────────────────────────────────────────────────

@router.get("/{slug}/orders")
def order_history(
    slug:   str,
    status: Optional[str] = None,   # filter by status
    date:   Optional[str] = None,   # "today" | "week" | "month"
    source: Optional[str] = None,   # filter by source
    skip:   int = 0,
    limit:  int = 50,
    user:   User    = Depends(require_owner),
    db:     Session = Depends(get_db),
):
    """
    Paginated order history with optional filters.
    Used by owner Orders tab. Shows WhatsApp (masked in frontend).
    """
    restaurant = _get_own_restaurant(slug, user, db)
    now        = datetime.now(timezone.utc)

    q = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.restaurant_id == restaurant.id)
    )

    if status:
        try:
            q = q.filter(Order.status == OrderStatus(status))
        except ValueError:
            pass

    if source:
        try:
            q = q.filter(Order.source == OrderSource(source))
        except ValueError:
            pass

    if date == "today":
        q = q.filter(Order.created_at >= now.replace(hour=0, minute=0, second=0, microsecond=0))
    elif date == "week":
        q = q.filter(Order.created_at >= now - timedelta(days=7))
    elif date == "month":
        q = q.filter(Order.created_at >= now.replace(day=1, hour=0, minute=0, second=0, microsecond=0))

    total  = q.count()
    orders = q.order_by(Order.created_at.desc()).offset(skip).limit(limit).all()

    return {
        "total":  total,
        "orders": [
            {
                "id":           o.id,
                "table_number": o.table_number,
                "status":       o.status,
                "total_amount": o.total_amount,
                "whatsapp":     o.whatsapp,   # owner can see this
                "source":       o.source,
                "created_at":   o.created_at,
                "completed_at": o.completed_at,
                "items": [
                    {
                        "name":             oi.name,
                        "price":            oi.price,
                        "quantity":         oi.quantity,
                        "variant_selection":oi.variant_selection,
                    }
                    for oi in o.items
                ],
            }
            for o in orders
        ],
    }


# ── CRM ───────────────────────────────────────────────────────────────────────

@router.get("/{slug}/customers")
def get_customers(
    slug:   str,
    filter: Optional[str] = None,   # vip | new | inactive
    skip:   int = 0,
    limit:  int = 50,
    user:   User    = Depends(require_owner),
    db:     Session = Depends(get_db),
):
    """
    CRM customer list — WhatsApp numbers visible to owner only.
    Junk numbers excluded. Sorted by visit count (most loyal first).
    """
    restaurant = _get_own_restaurant(slug, user, db)
    now        = datetime.now(timezone.utc)

    q = db.query(Customer).filter_by(restaurant_id=restaurant.id, is_junk=False)

    if filter == "vip":
        q = q.filter(Customer.visit_count >= 5)
    elif filter == "new":
        q = q.filter(Customer.visit_count == 1)
    elif filter == "inactive":
        cutoff = now - timedelta(days=30)
        q = q.filter(Customer.last_seen < cutoff)

    total     = q.count()
    customers = q.order_by(Customer.visit_count.desc()).offset(skip).limit(limit).all()

    junk_count = db.query(Customer).filter_by(restaurant_id=restaurant.id, is_junk=True).count()

    return {
        "total":      total,
        "junk_count": junk_count,
        "customers": [
            {
                "id":          c.id,
                "whatsapp":    c.whatsapp,
                "visit_count": c.visit_count,
                "total_spend": c.total_spend,
                "last_seen":   c.last_seen,
                "created_at":  c.created_at,
                "is_vip":      c.visit_count >= 5,
            }
            for c in customers
        ],
    }


# ── Reviews ────────────────────────────────────────────────────────────────────

@router.get("/{slug}/reviews/summary")
def review_summary(
    slug: str,
    user: User    = Depends(require_owner),
    db:   Session = Depends(get_db),
):
    """
    Review summary for owner dashboard Reviews tab.
    Returns: average, distribution by stars, recent reviews, Google funnel stats.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    reviews    = (
        db.query(Review)
        .filter_by(restaurant_id=restaurant.id)
        .order_by(Review.created_at.desc())
        .all()
    )

    if not reviews:
        return {"total": 0, "average": None, "distribution": {}, "funnel": {}, "recent": []}

    total   = len(reviews)
    average = round(sum(r.rating for r in reviews) / total, 1)
    dist    = {str(i): sum(1 for r in reviews if r.rating == i) for i in range(1, 6)}
    google_taps = sum(1 for r in reviews if r.sent_to_google)

    recent = [
        {
            "id":             r.id,
            "rating":         r.rating,
            "comment":        r.comment,
            "whatsapp":       r.whatsapp,
            "sent_to_google": r.sent_to_google,
            "created_at":     r.created_at,
        }
        for r in reviews[:20]
    ]

    return {
        "total":        total,
        "average":      average,
        "distribution": dist,
        "funnel": {
            "in_app_reviews":  total,
            "positive_reviews": sum(1 for r in reviews if r.rating >= 4),
            "google_taps":     google_taps,
        },
        "recent": recent,
    }


# ── Menu management (owner CRUD) ──────────────────────────────────────────────

@router.get("/{slug}/menu")
def get_menu_for_owner(
    slug: str,
    user: User    = Depends(require_owner),
    db:   Session = Depends(get_db),
):
    """
    Full menu including inactive items — for owner management tab.
    Same data structure as customer menu but includes is_active items for editing.
    """
    restaurant = (
        db.query(Restaurant)
        .options(joinedload(Restaurant.categories).joinedload(Category.items))
        .filter_by(slug=slug, is_active=True)
        .first()
    )
    if not restaurant or restaurant.id != user.restaurant_id:
        raise HTTPException(status_code=403, detail="Access denied")

    categories_out = []
    for cat in sorted(restaurant.categories, key=lambda c: c.display_order):
        items_out = [
            {
                "id":            item.id,
                "name":          item.name,
                "description":   item.description,
                "price":         item.price,
                "image_url":     item.image_url,
                "is_veg":        item.is_veg,
                "is_jain":       item.is_jain,
                "is_halal":      item.is_halal,
                "is_available":  item.is_available,
                "is_active":     item.is_active,
                "prep_time_mins":item.prep_time_mins,
                "variants":      item.variants,
                "display_order": item.display_order,
                "category_id":   item.category_id,
            }
            for item in sorted(cat.items, key=lambda i: i.display_order)
        ]
        categories_out.append({
            "id":            cat.id,
            "name":          cat.name,
            "display_order": cat.display_order,
            "is_active":     cat.is_active,
            "items":         items_out,
        })
    return {"categories": categories_out}


@router.post("/{slug}/menu/items", status_code=201)
def add_menu_item(
    slug:    str,
    payload: MenuItemIn,
    user:    User    = Depends(require_owner),
    db:      Session = Depends(get_db),
):
    """
    Add a new menu item.
    Once added, it appears on customer menu, kitchen screen, and owner dashboard
    automatically — no code change needed.
    """
    restaurant = _get_own_restaurant(slug, user, db)

    # Validate category belongs to this restaurant
    category = db.query(Category).filter_by(
        id=payload.category_id, restaurant_id=restaurant.id
    ).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    item = MenuItem(
        restaurant_id=restaurant.id,
        category_id=payload.category_id,
        name=payload.name,
        description=payload.description,
        price=payload.price,
        is_veg=payload.is_veg,
        is_jain=payload.is_jain,
        is_halal=payload.is_halal,
        prep_time_mins=payload.prep_time_mins,
        image_url=payload.image_url,
        variants=payload.variants,
        display_order=payload.display_order,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "name": item.name, "price": item.price}


@router.patch("/{slug}/menu/items/{item_id}")
def update_menu_item(
    slug:    str,
    item_id: int,
    payload: MenuItemUpdateIn,
    user:    User    = Depends(require_owner),
    db:      Session = Depends(get_db),
):
    """
    Update any field on a menu item — price, name, description, image, variants.
    Change propagates immediately: next time customer menu polls /api/menu/{slug},
    it gets the updated price. No restart, no code change.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    item = db.query(MenuItem).filter_by(id=item_id, restaurant_id=restaurant.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    # Only update fields that were explicitly passed
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(item, field, value)

    db.commit()
    db.refresh(item)
    return {"id": item.id, "name": item.name, "price": item.price}


@router.delete("/{slug}/menu/items/{item_id}")
def delete_menu_item(
    slug:    str,
    item_id: int,
    user:    User    = Depends(require_owner),
    db:      Session = Depends(get_db),
):
    """
    Soft-delete a menu item. Sets is_active=False — preserves order history.
    Item disappears from customer menu, kitchen screen, and owner menu list.
    Hard delete would break order_items snapshot foreign keys.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    item = db.query(MenuItem).filter_by(id=item_id, restaurant_id=restaurant.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    item.is_active = False
    db.commit()
    return {"message": f"'{item.name}' removed from menu"}


@router.post("/{slug}/menu/categories", status_code=201)
def add_category(
    slug:    str,
    payload: CategoryIn,
    user:    User    = Depends(require_owner),
    db:      Session = Depends(get_db),
):
    """
    Add a new menu category. Appears as a tab on the customer menu immediately.
    """
    restaurant = _get_own_restaurant(slug, user, db)
    cat = Category(
        restaurant_id=restaurant.id,
        name=payload.name,
        display_order=payload.display_order,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return {"id": cat.id, "name": cat.name}


# ── Restaurant settings ────────────────────────────────────────────────────────

@router.patch("/{slug}/settings")
def update_settings(
    slug:    str,
    payload: RestaurantSettingsIn,
    user:    User    = Depends(require_owner),
    db:      Session = Depends(get_db),
):
    """
    Update restaurant profile settings.
    All fields optional — only provided fields are updated.
    """
    restaurant = _get_own_restaurant(slug, user, db)

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(restaurant, field, value)

    db.commit()
    return {"message": "Settings updated"}


# ── Special offers ─────────────────────────────────────────────────────────────

@router.get("/{slug}/offers")
def list_offers(
    slug: str,
    user: User    = Depends(require_owner),
    db:   Session = Depends(get_db),
):
    """All offers (active and inactive) for the owner to manage."""
    restaurant = _get_own_restaurant(slug, user, db)
    offers = (
        db.query(SpecialOffer)
        .filter_by(restaurant_id=restaurant.id)
        .order_by(SpecialOffer.display_order)
        .all()
    )
    return [
        {
            "id": o.id, "label": o.label, "title": o.title,
            "subtitle": o.subtitle, "color": o.color,
            "is_active": o.is_active, "display_order": o.display_order,
        }
        for o in offers
    ]


@router.post("/{slug}/offers", status_code=201)
def create_offer(
    slug:    str,
    payload: OfferIn,
    user:    User    = Depends(require_owner),
    db:      Session = Depends(get_db),
):
    """Create a new special offer banner."""
    restaurant = _get_own_restaurant(slug, user, db)
    offer = SpecialOffer(restaurant_id=restaurant.id, **payload.model_dump())
    db.add(offer)
    db.commit()
    db.refresh(offer)
    return {"id": offer.id, "title": offer.title}


@router.patch("/{slug}/offers/{offer_id}")
def update_offer(
    slug:     str,
    offer_id: int,
    payload:  OfferUpdate,
    user:     User    = Depends(require_owner),
    db:       Session = Depends(get_db),
):
    """Update or toggle an offer. Set is_active=True to show on customer menu."""
    restaurant = _get_own_restaurant(slug, user, db)
    offer = db.query(SpecialOffer).filter_by(id=offer_id, restaurant_id=restaurant.id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(offer, field, value)

    db.commit()
    return {"id": offer.id, "is_active": offer.is_active}


@router.delete("/{slug}/offers/{offer_id}")
def delete_offer(
    slug:     str,
    offer_id: int,
    user:     User    = Depends(require_owner),
    db:       Session = Depends(get_db),
):
    """Delete an offer permanently."""
    restaurant = _get_own_restaurant(slug, user, db)
    offer = db.query(SpecialOffer).filter_by(id=offer_id, restaurant_id=restaurant.id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    db.delete(offer)
    db.commit()
    return {"message": "Offer deleted"}


# ── User management (admin resets, owner manages) ─────────────────────────────

@router.get("/{slug}/users")
def list_users(
    slug: str,
    user: User    = Depends(require_owner),
    db:   Session = Depends(get_db),
):
    """List all staff accounts for this restaurant."""
    from app.models import User as UserModel
    restaurant = _get_own_restaurant(slug, user, db)
    users = db.query(UserModel).filter_by(restaurant_id=restaurant.id, is_active=True).all()
    return [
        {"id": u.id, "username": u.username, "role": u.role.value}
        for u in users
    ]


@router.post("/{slug}/users", status_code=201)
def create_staff_user(
    slug: str,
    payload: dict,
    user: User    = Depends(require_owner),
    db:   Session = Depends(get_db),
):
    """
    Owner creates a new staff account (chef or another owner).
    Payload: {"username": "chef1", "password": "pass123", "role": "chef"}
    """
    from app.models import User as UserModel
    from app.auth import hash_password
    from app.models import UserRole

    restaurant = _get_own_restaurant(slug, user, db)

    username = payload.get("username", "").strip()
    password = payload.get("password", "")
    role_str = payload.get("role", "chef")

    if not username or not password:
        raise HTTPException(status_code=400, detail="Username and password required")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    existing = db.query(UserModel).filter_by(
        restaurant_id=restaurant.id, username=username
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Username already exists")

    try:
        role = UserRole(role_str)
    except ValueError:
        raise HTTPException(status_code=400, detail="Role must be 'owner' or 'chef'")

    new_user = UserModel(
        restaurant_id=restaurant.id,
        username=username,
        password_hash=hash_password(password),
        role=role,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"id": new_user.id, "username": new_user.username, "role": new_user.role.value}
