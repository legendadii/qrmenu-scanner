"""
Page router — serves the HTML shells.
FastAPI handles the API; these routes just return the HTML files.
JS in each page fetches data from the API on load.
"""
from fastapi import APIRouter
from fastapi.responses import FileResponse
import os

router = APIRouter()
STATIC = os.path.join(os.path.dirname(__file__), "..", "static")


@router.get("/menu/{slug}")
def menu_page(slug: str):
    return FileResponse(os.path.join(STATIC, "menu.html"))


@router.get("/kitchen/{slug}")
def kitchen_page(slug: str):
    return FileResponse(os.path.join(STATIC, "kitchen.html"))
