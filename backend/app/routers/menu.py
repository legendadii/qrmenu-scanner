"""
Customer-facing menu router.
All endpoints are public — no auth needed for customers.

GET  /api/menu/{slug}                      → full menu for customer (single source of truth from DB)
GET  /api/menu/{slug}/customer-context     → returning customer data for reorder + loyalty
POST /api/menu/{slug}/order                → place an order
GET  /api/menu/{slug}/order/{id}/status    → poll order status (live tracker)
POST /api/menu/{slug}/review               → submit in-app review
GET  /api/menu/{slug}/offers               → active special offers
"""

import re
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    Restaurant, Category, MenuItem, Order, OrderItem,
    OrderStatus, OrderSource, Customer, Review, SpecialOffer,
)

router = APIRouter(tags=["customer"])


# ── Helpers ───────────────────────────────────────────────────────────────────

def _is_junk_number(number: str) -> bool:
    """
    Detect fake/placeholder WhatsApp numbers.
    Flags: all same digit, known test patterns, too short.
    """
    digits = re.sub(r"\D", "", number)
    if len(digits) < 10:
        return True
    if len(set(digits)) <= 2:           # e.g. 9999999999
        return True
    if digits in ("1234567890", "0987654321"):
        return True
    return False


def _get_restaurant_or_404(slug: str, db: Session) -> Restaurant:
    """Fetch active restaurant by slug, raise 404 if not found."""
    r = db.query(Restaurant).filter_by(slug=slug, is_active=True).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    return r


def _upsert_customer(db: Session, restaurant_id: int, whatsapp: str, order_total: float) -> Customer:
    """
    Create or update a customer record when an order is placed.
    Increments visit_count and total_spend — drives CRM analytics.
    """
    customer = db.query(Customer).filter_by(
        restaurant_id=restaurant_id, whatsapp=whatsapp
    ).first()
    if customer:
        customer.visit_count += 1
        customer.total_spend  = (customer.total_spend or 0) + order_total
        customer.last_seen    = datetime.now(timezone.utc)
    else:
        customer = Customer(
            restaurant_id=restaurant_id,
            whatsapp=whatsapp,
            is_junk=_is_junk_number(whatsapp),
            visit_count=1,
            total_spend=order_total,
        )
        db.add(customer)
    return customer


# ── Input schemas ─────────────────────────────────────────────────────────────

class OrderItemIn(BaseModel):
    menu_item_id:      int
    quantity:          int
    variant_selection: Optional[dict] = None
    # variant_selection example:
    # {"portion": "Half", "spice": "Mild", "addons": ["Extra Cheese"],
    #  "special_instructions": "Not too salty"}


class OrderIn(BaseModel):
    table_number: str
    whatsapp:     Optional[str] = None
    items:        list[OrderItemIn]
    source:       Optional[str] = "dine_in"   # dine_in | takeaway | delivery

    @field_validator("whatsapp")
    @classmethod
    def validate_whatsapp(cls, v):
        """Strip spaces/dashes, verify format."""
        if v is None:
            return v
        cleaned = re.sub(r"[\s\-()+]", "", v)
        if not re.match(r"^\d{10,13}$", cleaned):
            raise ValueError("Invalid WhatsApp number")
        return cleaned


class ReviewIn(BaseModel):
    order_id:      Optional[int] = None
    rating:        int           # 1-5
    comment:       Optional[str] = None
    whatsapp:      Optional[str] = None
    sent_to_google: bool = False  # did customer tap the Google link?


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/menu/{slug}")
def get_menu(slug: str, db: Session = Depends(get_db)):
    """
    Returns the complete menu for a restaurant.
    This is the SINGLE SOURCE OF TRUTH — customer menu, kitchen menu tab,
    and owner menu management all read from here.
    Includes: bestseller flags, today's order counts, active offers.
    """
    restaurant = (
        db.query(Restaurant)
        .options(
            joinedload(Restaurant.categories).joinedload(Category.items),
            joinedload(Restaurant.offers),
        )
        .filter_by(slug=slug, is_active=True)
        .first()
    )
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    # Top 3 most ordered items = bestsellers
    bestseller_result = (
        db.query(OrderItem.menu_item_id, func.sum(OrderItem.quantity).label("total"))
        .join(Order)
        .filter(Order.restaurant_id == restaurant.id)
        .group_by(OrderItem.menu_item_id)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(3)
        .all()
    )
    bestseller_ids = {row.menu_item_id for row in bestseller_result}

    # Orders per item in last 24h = social proof counter
    since = datetime.now(timezone.utc) - timedelta(hours=24)
    recent_counts = (
        db.query(OrderItem.menu_item_id, func.sum(OrderItem.quantity).label("count"))
        .join(Order)
        .filter(Order.restaurant_id == restaurant.id, Order.created_at >= since)
        .group_by(OrderItem.menu_item_id)
        .all()
    )
    orders_today = {row.menu_item_id: int(row.count) for row in recent_counts}

    # Build response — categories sorted by display_order
    categories_out = []
    for cat in sorted(
        [c for c in restaurant.categories if c.is_active],
        key=lambda c: c.display_order
    ):
        items_out = []
        for item in sorted(
            [i for i in cat.items if i.is_active],
            key=lambda i: i.display_order
        ):
            items_out.append({
                "id":            item.id,
                "name":          item.name,
                "description":   item.description,
                "price":         item.price,
                "image_url":     item.image_url,
                "is_veg":        item.is_veg,
                "is_jain":       item.is_jain,
                "is_halal":      item.is_halal,
                "is_available":  item.is_available,
                "prep_time_mins":item.prep_time_mins,
                "variants":      item.variants,
                "display_order": item.display_order,
                "is_bestseller": item.id in bestseller_ids,
                "orders_today":  orders_today.get(item.id, 0),
            })
        categories_out.append({
            "id":            cat.id,
            "name":          cat.name,
            "display_order": cat.display_order,
            "items":         items_out,
        })

    # Active offers only
    active_offers = [
        {
            "id":       o.id,
            "label":    o.label,
            "title":    o.title,
            "subtitle": o.subtitle,
            "color":    o.color,
        }
        for o in sorted(restaurant.offers, key=lambda o: o.display_order)
        if o.is_active
    ]

    return {
        "id":                 restaurant.id,
        "slug":               restaurant.slug,
        "name":               restaurant.name,
        "logo_url":           restaurant.logo_url,
        "primary_color":      restaurant.primary_color,
        "chef_pick":          restaurant.chef_pick,
        "wait_time_mins":     restaurant.wait_time_mins,
        "google_review_url":  restaurant.google_review_url,
        "loyalty_threshold":  restaurant.loyalty_threshold,
        "loyalty_reward":     restaurant.loyalty_reward,
        "address":            restaurant.address,
        "phone":              restaurant.phone,
        "opening_hours":      restaurant.opening_hours,
        "special_offers":     active_offers,
        "categories":         categories_out,
    }


@router.get("/menu/{slug}/customer-context")
def customer_context(slug: str, whatsapp: str, db: Session = Depends(get_db)):
    """
    Called when customer enters their WhatsApp number in the cart.
    Returns visit count, last order items (for 1-tap reorder), loyalty progress.
    Frontend uses this to show the "Welcome back" banner.
    """
    restaurant = _get_restaurant_or_404(slug, db)

    customer = db.query(Customer).filter_by(
        restaurant_id=restaurant.id, whatsapp=whatsapp
    ).first()

    if not customer:
        return {"is_returning": False, "visit_count": 0, "last_order": None}

    # Last order with all items
    last_order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter_by(restaurant_id=restaurant.id, customer_id=customer.id)
        .order_by(Order.created_at.desc())
        .first()
    )

    return {
        "is_returning":      True,
        "visit_count":       customer.visit_count,
        "loyalty_threshold": restaurant.loyalty_threshold,
        "loyalty_reward":    restaurant.loyalty_reward,
        "last_order": {
            "id":    last_order.id,
            "total": last_order.total_amount,
            "items": [
                {
                    "menu_item_id":     oi.menu_item_id,
                    "name":             oi.name,
                    "price":            oi.price,
                    "quantity":         oi.quantity,
                    "variant_selection":oi.variant_selection,
                }
                for oi in last_order.items
            ],
        } if last_order else None,
    }


@router.post("/menu/{slug}/order", status_code=201)
def place_order(slug: str, payload: OrderIn, db: Session = Depends(get_db)):
    """
    Place a new order. This is the core transaction.
    - Validates all items belong to this restaurant and are available
    - Calculates price server-side (never trust client total)
    - Variant price overrides base price if a portion is selected
    - Upserts customer record to update CRM data
    - Returns order_id which frontend uses to poll live status
    """
    restaurant = _get_restaurant_or_404(slug, db)

    if not payload.items:
        raise HTTPException(status_code=400, detail="Order must have at least one item")

    # Fetch all menu items in one query
    item_ids = [i.menu_item_id for i in payload.items]
    db_items = (
        db.query(MenuItem)
        .filter(
            MenuItem.id.in_(item_ids),
            MenuItem.restaurant_id == restaurant.id,
            MenuItem.is_active == True,
        )
        .all()
    )
    item_map = {i.id: i for i in db_items}

    # Validate every requested item exists and is available
    for line in payload.items:
        if line.menu_item_id not in item_map:
            raise HTTPException(status_code=400, detail=f"Item {line.menu_item_id} not found")
        if not item_map[line.menu_item_id].is_available:
            raise HTTPException(
                status_code=400,
                detail=f"'{item_map[line.menu_item_id].name}' is currently unavailable"
            )

    # Upsert customer if WhatsApp provided
    customer = None
    total    = 0.0
    order_items = []

    for line in payload.items:
        mi    = item_map[line.menu_item_id]
        price = mi.price   # start with base price

        # Apply variant portion price if selected
        if line.variant_selection and mi.variants:
            for portion in (mi.variants.get("portions") or []):
                if portion["name"] == (line.variant_selection.get("portion") or ""):
                    price = portion["price"]
                    break
            # Add addon prices
            selected_addons = line.variant_selection.get("addons") or []
            for addon in (mi.variants.get("addons") or []):
                if addon["name"] in selected_addons and "price" in addon:
                    price += addon["price"]

        subtotal = round(price * line.quantity, 2)
        total   += subtotal
        order_items.append(
            OrderItem(
                menu_item_id=mi.id,
                name=mi.name,         # snapshot
                price=price,          # snapshot
                quantity=line.quantity,
                variant_selection=line.variant_selection,
            )
        )

    total = round(total, 2)

    # Upsert customer AFTER total is calculated
    if payload.whatsapp:
        customer = _upsert_customer(db, restaurant.id, payload.whatsapp, total)
        db.flush()

    # Validate order source
    try:
        source = OrderSource(payload.source or "dine_in")
    except ValueError:
        source = OrderSource.dine_in

    order = Order(
        restaurant_id=restaurant.id,
        customer_id=customer.id if customer else None,
        table_number=payload.table_number,
        whatsapp=payload.whatsapp,
        total_amount=total,
        status=OrderStatus.pending,
        source=source,
        items=order_items,
    )
    db.add(order)
    db.commit()
    db.refresh(order)

    return {
        "id":              order.id,
        "table_number":    order.table_number,
        "status":          order.status,
        "total_amount":    order.total_amount,
        "google_review_url": restaurant.google_review_url,
        "loyalty_threshold": restaurant.loyalty_threshold,
        "loyalty_reward":    restaurant.loyalty_reward,
        "visit_count":       customer.visit_count if customer else None,
        "items": [
            {
                "name":             oi.name,
                "price":            oi.price,
                "quantity":         oi.quantity,
                "variant_selection":oi.variant_selection,
            }
            for oi in order.items
        ],
    }


@router.get("/menu/{slug}/orders/history")
def order_history(slug: str, whatsapp: str, db: Session = Depends(get_db)):
    """
    Returns all past orders for a customer identified by WhatsApp number.
    Used to populate the Orders tab in the customer menu.
    """
    restaurant = _get_restaurant_or_404(slug, db)
    customer = db.query(Customer).filter_by(
        restaurant_id=restaurant.id, whatsapp=whatsapp
    ).first()
    if not customer:
        return []

    orders = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter_by(restaurant_id=restaurant.id, customer_id=customer.id)
        .order_by(Order.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id":           o.id,
            "status":       o.status.value,
            "total_amount": o.total_amount,
            "table_number": o.table_number,
            "created_at":   o.created_at.isoformat(),
            "items": [
                {"name": oi.name, "qty": oi.quantity, "price": oi.price}
                for oi in o.items
            ],
        }
        for o in orders
    ]


@router.get("/menu/{slug}/order/{order_id}/status")
def order_status(slug: str, order_id: int, db: Session = Depends(get_db)):
    """
    Customer polls this every 5s to drive the live 4-step order tracker.
    Returns just id + status — minimal payload, called frequently.
    """
    restaurant = _get_restaurant_or_404(slug, db)
    order = db.query(Order).filter_by(id=order_id, restaurant_id=restaurant.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"id": order.id, "status": order.status}


@router.post("/menu/{slug}/review", status_code=201)
def submit_review(slug: str, payload: ReviewIn, db: Session = Depends(get_db)):
    """
    Store an in-app review. Called after customer taps stars on success screen.
    - Saves all reviews (1-5 stars) to DB — owner sees everything
    - sent_to_google flag set by frontend when customer taps the Google link
    - Negative reviews (1-3 stars) never shown the Google link (handled in frontend)
    """
    restaurant = _get_restaurant_or_404(slug, db)

    if not (1 <= payload.rating <= 5):
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5")

    # Find customer by WhatsApp if provided
    customer_id = None
    if payload.whatsapp:
        customer = db.query(Customer).filter_by(
            restaurant_id=restaurant.id, whatsapp=payload.whatsapp
        ).first()
        if customer:
            customer_id = customer.id

    review = Review(
        restaurant_id=restaurant.id,
        order_id=payload.order_id,
        customer_id=customer_id,
        whatsapp=payload.whatsapp,
        rating=payload.rating,
        comment=payload.comment,
        sent_to_google=payload.sent_to_google,
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return {"id": review.id, "message": "Review saved"}
