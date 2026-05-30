"""
QRMenu API — main entry point.

Routes:
  /api/menu/{slug}/*     → customer-facing (public)
  /api/kitchen/{slug}/*  → chef screen (JWT: chef or owner)
  /api/owner/{slug}/*    → owner dashboard (JWT: owner only)
  /api/auth/*            → login, password change
  /api/admin/*           → consultant admin (API key)
  /api/docs              → Swagger UI (disable in production if needed)
  /health                → health check for Render uptime monitor
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.database import init_db
from app.routers import menu, kitchen, owner, admin, auth

app = FastAPI(
    title="QRMenu API",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS — tighten allow_origins to your frontend domain in production
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router,    prefix="/api")
app.include_router(menu.router,    prefix="/api")
app.include_router(kitchen.router, prefix="/api")
app.include_router(owner.router,   prefix="/api")
app.include_router(admin.router,   prefix="/api")

# Static files (food images served from /static/images/)
if os.path.exists("static"):
    app.mount("/static", StaticFiles(directory="static"), name="static")


@app.on_event("startup")
def on_startup():
    """Create all DB tables on first run. Safe to call multiple times."""
    init_db()


@app.get("/health")
def health():
    """Health check endpoint — Render uses this to verify the app is running."""
    return {"status": "ok", "version": "1.0.0"}
