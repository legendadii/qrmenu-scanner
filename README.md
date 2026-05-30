# QRMenu Scanner

A multi-tenant QR-based digital ordering system for Tier 2/3 city restaurants in India.

Customers scan a QR code on their table, browse the menu, and place orders directly from their phone — no app download required. Every order captures the customer's WhatsApp number, building the restaurant's CRM over time.

---

## What's Inside

```
qrmenu-scanner/
├── backend/                  ← Python FastAPI backend
│   ├── main.py               ← App entry point, router registration
│   ├── seed.py               ← Seeds a demo restaurant (Spice Garden)
│   ├── migrate.py            ← Safe idempotent DB migration script
│   ├── requirements.txt      ← Python dependencies
│   ├── .env                  ← Environment variables (create this)
│   ├── static/
│   │   └── images/           ← Food item images served at /static/images/
│   └── app/
│       ├── database.py       ← SQLAlchemy engine, session, init_db()
│       ├── models.py         ← All DB models (8 tables)
│       ├── schemas.py        ← Pydantic request/response schemas
│       ├── auth.py           ← JWT tokens, bcrypt, role guards
│       └── routers/
│           ├── menu.py       ← Public customer API
│           ├── kitchen.py    ← Chef screen API (JWT protected)
│           ├── owner.py      ← Owner dashboard API (JWT protected)
│           ├── auth.py       ← Login, password change
│           └── admin.py      ← Consultant admin API (API key protected)
│
└── frontend/                 ← Next.js 14 frontend
    ├── app/
    │   ├── page.tsx          ← Customer menu (mobile-first)
    │   ├── kitchen/
    │   │   └── page.tsx      ← Chef / kitchen dashboard
    │   └── owner/
    │       └── page.tsx      ← Owner dashboard (8 tabs)
    ├── components/
    │   ├── menu/             ← All customer menu components
    │   └── ui/               ← shadcn/ui base components
    ├── lib/
    │   ├── api.ts            ← All backend API calls + TypeScript types
    │   ├── types.ts          ← Shared TypeScript interfaces
    │   └── utils.ts          ← Utility helpers
    └── public/
        └── images/           ← Food item images (19 photos)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.11+ · FastAPI · SQLAlchemy 2.0 · Pydantic v2 |
| Database (dev) | SQLite (zero config) |
| Database (prod) | PostgreSQL on Neon / Supabase |
| Auth | JWT (python-jose) · bcrypt (passlib) |
| Frontend | Next.js 14 · TypeScript · Tailwind CSS · shadcn/ui |
| QR Generation | Python `qrcode` library |
| Hosting (prod) | Render.com (backend) + Vercel (frontend) |

---

## Prerequisites

| Tool | Min Version | Check |
|---|---|---|
| Python | 3.10+ | `python --version` |
| Node.js | 18+ | `node --version` |
| npm | any | `npm --version` |
| Git | any | `git --version` |

---

## Local Setup — Step by Step

### Part 1 — Backend

**1. Go to the backend folder**
```bash
cd backend
```

**2. Create the `.env` file**

Create a file named `.env` with this content:
```
DATABASE_URL=sqlite:///./qrmenu_dev.db
ADMIN_API_KEY=dev-secret-change-this
JWT_SECRET=change-this-in-production-use-32-char-random-string
```

**3. Create and activate a Python virtual environment**
```bash
# Create
python -m venv venv

# Activate (Mac/Linux)
source venv/bin/activate

# Activate (Windows)
venv\Scripts\activate
```

**4. Install dependencies**
```bash
pip install -r requirements.txt
```

**5. Run database migrations**
```bash
python migrate.py
```
Expected output: `✓ New tables created` and `── Migration complete ──`

**6. Start the backend server**
```bash
uvicorn main:app --reload --port 8000
```
Expected: `Uvicorn running on http://127.0.0.1:8000`

**7. Seed demo restaurant data** *(open a new terminal tab)*
```bash
cd backend
source venv/bin/activate   # or venv\Scripts\activate on Windows
python seed.py
```
Expected:
```
✅  Restaurant created: Spice Garden
   Customer menu   →  http://localhost:8000/menu/spice-garden
   Kitchen screen  →  http://localhost:8000/kitchen
   Owner dashboard →  http://localhost:8000/owner
```
> If you see `Slug 'spice-garden' already exists` — that's fine, skip this step.

---

### Part 2 — Frontend

**8. Go to the frontend folder** *(new terminal tab)*
```bash
cd frontend
```

**9. Install dependencies**
```bash
npm install
```

**10. Start the dev server**
```bash
npm run dev
```
Expected: `✓ Ready — Local: http://localhost:3000`

---

## Open the App

You need **two terminals running** — one for backend (port 8000), one for frontend (port 3000).

| URL | What it is | Login |
|---|---|---|
| `http://localhost:3000` | Customer menu — scan & order page | Enter WhatsApp number |
| `http://localhost:3000/kitchen` | Chef / kitchen live order screen | `chef1` / `chef123` |
| `http://localhost:3000/owner` | Owner dashboard (analytics, CRM, menu) | `owner` / `owner123` |
| `http://localhost:8000/api/docs` | Interactive API documentation (Swagger) | — |
| `http://localhost:8000/health` | Health check | — |

---

## Demo Credentials

| Role | Username | Password | Access |
|---|---|---|---|
| Owner | `owner` | `owner123` | Full dashboard + Kitchen |
| Chef | `chef1` | `chef123` | Kitchen screen only |
| Admin API | — | `dev-secret-change-this` | `x-api-key` header |

> Change all passwords before any public deployment.

---

## Database Schema

Eight tables — all multi-tenant (every table has `restaurant_id`):

| Table | Purpose |
|---|---|
| `restaurants` | One row per restaurant — slug, branding, settings |
| `users` | Staff accounts (owner / chef roles) |
| `categories` | Menu categories (Starters, Main Course, etc.) |
| `menu_items` | Items with price, dietary flags, variants JSON |
| `special_offers` | Banner offers shown on customer menu |
| `customers` | **The CRM** — one row per WhatsApp number per restaurant |
| `orders` | Every order ever placed (never deleted) |
| `order_items` | Line items with price/name snapshots at order time |
| `reviews` | In-app ratings + Google review funnel |

---

## API Overview

### Public (no auth)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/api/menu/{slug}` | Full menu for a restaurant |
| POST | `/api/menu/{slug}/order` | Place an order |
| GET | `/api/menu/{slug}/order/{id}/status` | Poll order status |
| GET | `/api/menu/{slug}/customer-context` | Returning customer data |
| POST | `/api/menu/{slug}/review` | Submit a review |

### Staff (JWT — login first)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Get JWT token |
| GET | `/api/kitchen/{slug}/orders` | Live order feed (polls every 3s) |
| PATCH | `/api/kitchen/{slug}/orders/{id}/status` | Advance order status |
| PATCH | `/api/kitchen/{slug}/items/{id}/availability` | Mark item sold out |
| GET | `/api/owner/{slug}/analytics` | Revenue, top items, peak hours |
| GET | `/api/owner/{slug}/customers` | CRM customer list |
| GET | `/api/owner/{slug}/orders` | Order history with filters |
| GET | `/api/owner/{slug}/reviews/summary` | Rating summary + Google funnel |

### Admin (API key header: `x-api-key`)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/admin/restaurants` | Create new restaurant + seed menu |
| GET | `/api/admin/restaurants` | List all restaurants |
| GET | `/api/admin/{slug}/qr` | Download QR code PNG |

Full interactive docs: `http://localhost:8000/api/docs`

---

## Adding a New Restaurant

Hit the admin endpoint once with the full menu JSON:

```bash
curl -X POST http://localhost:8000/api/admin/restaurants \
  -H "x-api-key: dev-secret-change-this" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "my-restaurant",
    "name": "My Restaurant",
    "primary_color": "#E63946",
    "users": [
      {"username": "owner", "password": "secure123", "role": "owner"},
      {"username": "chef",  "password": "chef456",   "role": "chef"}
    ],
    "categories": [
      {
        "name": "Starters",
        "items": [
          {"name": "Paneer Tikka", "price": 220, "is_veg": true}
        ]
      }
    ]
  }'
```

Then generate the QR code:
```bash
curl "http://localhost:8000/api/admin/my-restaurant/qr?base_url=https://your-app.com" \
  -H "x-api-key: dev-secret-change-this" \
  --output my-restaurant-qr.png
```

Print and laminate. Done.

---

## Every Time You Want to Run (After First Setup)

**Terminal 1 — Backend:**
```bash
cd backend
source venv/bin/activate      # Windows: venv\Scripts\activate
uvicorn main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

Open `http://localhost:3000`.

---

## Troubleshooting

**Port already in use**
```bash
# Mac/Linux
lsof -ti:8000 | xargs kill -9
lsof -ti:3000 | xargs kill -9

# Windows PowerShell
netstat -ano | findstr :8000
taskkill /PID <pid> /F
```

**Images not loading**
Copy images from `frontend/public/images/` into `backend/static/images/`:
```bash
cp frontend/public/images/*.png backend/static/images/
```

**Frontend can't reach backend**
Check `frontend/lib/api.ts` line 1 — the base URL defaults to `http://localhost:8000`.
To override, create `frontend/.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

**Unicode errors on Windows (Python)**
```bash
set PYTHONUTF8=1
python migrate.py
```
