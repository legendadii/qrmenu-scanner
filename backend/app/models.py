"""
Database models — single source of truth for all data.

Design principles:
- Multi-tenant from line 1: every table has restaurant_id
- Snapshots on order_items: price/name stored at order time, never recalculate
- Soft deletes: is_active flag instead of hard delete
- One row per WhatsApp per restaurant in customers table
"""

from sqlalchemy import (
    Column, String, Integer, Float, Boolean,
    DateTime, ForeignKey, Text, Enum, JSON, UniqueConstraint
)
from sqlalchemy.orm import relationship, declarative_base
from sqlalchemy.sql import func
import enum

Base = declarative_base()


# ── Enums ─────────────────────────────────────────────────────────────────────

class OrderStatus(str, enum.Enum):
    pending   = "pending"
    confirmed = "confirmed"
    preparing = "preparing"
    ready     = "ready"
    completed = "completed"


class OrderSource(str, enum.Enum):
    """How the order arrived — used for revenue breakdown in analytics."""
    dine_in  = "dine_in"   # QR scan at table
    takeaway = "takeaway"  # Counter order
    delivery = "delivery"  # Direct delivery
    zomato   = "zomato"    # Zomato online order
    swiggy   = "swiggy"    # Swiggy online order
    district = "district"  # District table booking


class UserRole(str, enum.Enum):
    owner = "owner"    # Can see owner dashboard + change password
    chef  = "chef"     # Can see kitchen screen only


# ── Core tables ────────────────────────────────────────────────────────────────

class Restaurant(Base):
    """One row per restaurant. slug drives every URL."""
    __tablename__ = "restaurants"

    id                = Column(Integer, primary_key=True)
    slug              = Column(String(80),  unique=True, nullable=False, index=True)
    owner_token       = Column(String(8),   unique=True, nullable=False, index=True)
    name              = Column(String(200), nullable=False)
    logo_url          = Column(String(500))
    primary_color     = Column(String(7),   default="#E63946")
    whatsapp_number   = Column(String(15))                    # owner contact
    google_review_url = Column(String(500))                   # deep-link for review prompt
    chef_pick         = Column(Text)                          # today's special shown on customer menu
    wait_time_mins    = Column(Integer)                       # null = kitchen not busy
    loyalty_threshold = Column(Integer, default=5)           # visits to earn reward
    loyalty_reward    = Column(String(200))                   # "Free starter on 5th visit"
    address           = Column(String(500))                   # shown on account tab
    phone             = Column(String(20))                    # shown on account tab
    opening_hours     = Column(String(100))                   # "11am – 11pm"
    is_active         = Column(Boolean, default=True)
    created_at        = Column(DateTime(timezone=True), server_default=func.now())

    categories = relationship("Category",   back_populates="restaurant", cascade="all, delete")
    orders     = relationship("Order",      back_populates="restaurant", cascade="all, delete")
    customers  = relationship("Customer",   back_populates="restaurant", cascade="all, delete")
    users      = relationship("User",       back_populates="restaurant", cascade="all, delete")
    offers     = relationship("SpecialOffer", back_populates="restaurant", cascade="all, delete")


class User(Base):
    """
    Credentials for /kitchen and /owner access.
    One restaurant can have multiple users (owner + multiple chefs).
    Password stored as bcrypt hash — never plaintext.
    """
    __tablename__ = "users"

    id            = Column(Integer, primary_key=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    username      = Column(String(80), nullable=False)
    password_hash = Column(String(200), nullable=False)   # bcrypt hash
    role          = Column(Enum(UserRole), nullable=False)
    is_active     = Column(Boolean, default=True)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())

    # username must be unique per restaurant
    __table_args__ = (UniqueConstraint("restaurant_id", "username", name="uq_user_restaurant"),)

    restaurant = relationship("Restaurant", back_populates="users")


class Category(Base):
    """Menu categories. display_order controls the tab order."""
    __tablename__ = "categories"

    id            = Column(Integer, primary_key=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    name          = Column(String(100), nullable=False)
    display_order = Column(Integer, default=0)
    is_active     = Column(Boolean, default=True)

    restaurant = relationship("Restaurant", back_populates="categories")
    items      = relationship("MenuItem", back_populates="category", cascade="all, delete")


class MenuItem(Base):
    """
    Single source of truth for every menu item.
    Changing price/name here updates customer menu, kitchen screen,
    and owner dashboard simultaneously — no duplication.

    Variants JSON schema:
    {
      "portions": [{"name": "Half", "price": 180}, {"name": "Full", "price": 300}],
      "spice":    [{"name": "Mild"}, {"name": "Medium"}, {"name": "Extra Spicy"}],
      "addons":   [{"name": "Extra Cheese", "price": 30}]
    }
    null = no variants, plain ADD button shown.
    """
    __tablename__ = "menu_items"

    id             = Column(Integer, primary_key=True)
    restaurant_id  = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    category_id    = Column(Integer, ForeignKey("categories.id"), nullable=False)
    name           = Column(String(200), nullable=False)
    description    = Column(Text)
    price          = Column(Float, nullable=False)
    image_url      = Column(String(500))
    is_veg         = Column(Boolean, default=True)
    is_jain        = Column(Boolean, default=False)   # no onion/garlic
    is_halal       = Column(Boolean, default=True)
    is_available   = Column(Boolean, default=True)    # toggled by chef in real-time
    prep_time_mins = Column(Integer)                  # shown as "Ready in ~12 min"
    display_order  = Column(Integer, default=0)
    variants       = Column(JSON, nullable=True)
    is_active      = Column(Boolean, default=True)    # soft delete
    created_at     = Column(DateTime(timezone=True), server_default=func.now())
    updated_at     = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    category  = relationship("Category", back_populates="items")


class SpecialOffer(Base):
    """
    Active offers shown as banners on the customer menu.
    Owner toggles is_active — no code change needed.
    """
    __tablename__ = "special_offers"

    id            = Column(Integer, primary_key=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    label         = Column(String(20), default="OFFER")  # "OFFER" | "NEW" | "LIMITED"
    title         = Column(String(200), nullable=False)  # "Free Gulab Jamun on orders above ₹500"
    subtitle      = Column(String(200))                  # "Valid today only"
    color         = Column(String(7), default="#D4A017")
    is_active     = Column(Boolean, default=False)
    display_order = Column(Integer, default=0)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())

    restaurant = relationship("Restaurant", back_populates="offers")


class Customer(Base):
    """
    One row per unique WhatsApp number per restaurant.
    This IS the CRM — the core asset of the product.
    """
    __tablename__ = "customers"

    id            = Column(Integer, primary_key=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    whatsapp      = Column(String(15), nullable=False)
    is_junk       = Column(Boolean, default=False)   # auto-detected fake numbers
    visit_count   = Column(Integer, default=0)
    total_spend   = Column(Float, default=0.0)       # cumulative spend for CRM analytics
    last_seen     = Column(DateTime(timezone=True), server_default=func.now())
    created_at    = Column(DateTime(timezone=True), server_default=func.now())

    # One customer per WhatsApp per restaurant
    __table_args__ = (UniqueConstraint("restaurant_id", "whatsapp", name="uq_customer_wa"),)

    restaurant = relationship("Restaurant", back_populates="customers")
    orders     = relationship("Order", back_populates="customer")
    reviews    = relationship("Review", back_populates="customer")


class Order(Base):
    """
    Every order ever placed. Never delete.
    source field drives the revenue breakdown tab in owner dashboard.
    """
    __tablename__ = "orders"

    id            = Column(Integer, primary_key=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    customer_id   = Column(Integer, ForeignKey("customers.id"), nullable=True)
    table_number  = Column(String(10))
    status        = Column(Enum(OrderStatus), default=OrderStatus.pending, nullable=False)
    total_amount  = Column(Float, nullable=False)
    whatsapp      = Column(String(15))              # denormalised — survives customer deletion
    source        = Column(Enum(OrderSource), default=OrderSource.dine_in)  # revenue breakdown
    special_instructions = Column(Text)             # order-level note
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    completed_at  = Column(DateTime, nullable=True)

    restaurant = relationship("Restaurant", back_populates="orders")
    customer   = relationship("Customer",  back_populates="orders")
    items      = relationship("OrderItem", back_populates="order", cascade="all, delete")
    review     = relationship("Review",    back_populates="order", uselist=False)


class OrderItem(Base):
    """
    Line items for each order.
    name + price are SNAPSHOTS at order time.
    If menu price changes tomorrow, this order still shows what was charged.
    """
    __tablename__ = "order_items"

    id                = Column(Integer, primary_key=True)
    order_id          = Column(Integer, ForeignKey("orders.id"), nullable=False, index=True)
    menu_item_id      = Column(Integer, ForeignKey("menu_items.id"), nullable=False)
    name              = Column(String(200), nullable=False)   # snapshot
    price             = Column(Float, nullable=False)          # snapshot (unit price after variant)
    quantity          = Column(Integer, nullable=False)
    variant_selection = Column(JSON, nullable=True)            # snapshot of what was selected
    # e.g. {"portion": "Half", "spice": "Extra Spicy", "addons": ["Extra Cheese"],
    #        "special_instructions": "Not too salty"}

    order     = relationship("Order",    back_populates="items")
    menu_item = relationship("MenuItem")


class Review(Base):
    """
    In-app rating + comment. Stored regardless of whether user went to Google.
    Owner sees all reviews. Google only sees 4-5 star ones (handled in frontend).
    sent_to_google = True means user tapped the Google review button.
    """
    __tablename__ = "reviews"

    id             = Column(Integer, primary_key=True)
    restaurant_id  = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    order_id       = Column(Integer, ForeignKey("orders.id"), nullable=True)
    customer_id    = Column(Integer, ForeignKey("customers.id"), nullable=True)
    whatsapp       = Column(String(15))              # denormalised snapshot
    rating         = Column(Integer, nullable=False) # 1-5
    comment        = Column(Text)
    sent_to_google = Column(Boolean, default=False)
    created_at     = Column(DateTime(timezone=True), server_default=func.now())

    order    = relationship("Order",    back_populates="review")
    customer = relationship("Customer", back_populates="reviews")
