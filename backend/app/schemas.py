from pydantic import BaseModel, field_validator
from typing import Optional, Any
from datetime import datetime
from app.models import OrderStatus
import re


class OrderItemIn(BaseModel):
    menu_item_id: int
    quantity: int
    variant_selection: Optional[Any] = None   # {"portion": "Half", "spice": "Mild", "addons": ["Extra Gravy"]}


class OrderIn(BaseModel):
    table_number: str
    whatsapp: Optional[str] = None
    items: list[OrderItemIn]

    @field_validator("whatsapp")
    @classmethod
    def validate_whatsapp(cls, v):
        if v is None:
            return v
        cleaned = re.sub(r"[\s\-()]", "", v)
        if not re.match(r"^\+?[0-9]{10,13}$", cleaned):
            raise ValueError("Invalid WhatsApp number")
        return cleaned


class StatusUpdateIn(BaseModel):
    status: OrderStatus


# Keep these for backward compat with kitchen screen
class OrderItemOut(BaseModel):
    name: str
    price: float
    quantity: int
    variant_selection: Optional[Any] = None

    class Config:
        from_attributes = True


class LiveOrderOut(BaseModel):
    id: int
    table_number: Optional[str]
    status: OrderStatus
    total_amount: float
    whatsapp: Optional[str]
    items: list[OrderItemOut]
    created_at: datetime
    age_seconds: int

    class Config:
        from_attributes = True


class OrderOut(BaseModel):
    id: int
    table_number: Optional[str]
    status: OrderStatus
    total_amount: float

    class Config:
        from_attributes = True


# Keep for any existing code that imports it
class RestaurantOut(BaseModel):
    id: int
    slug: str
    name: str
    logo_url: Optional[str]
    primary_color: str

    class Config:
        from_attributes = True
