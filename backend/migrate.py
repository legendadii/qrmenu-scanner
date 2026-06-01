"""
Safe idempotent database migration.
Adds new columns to existing tables without destroying data.
Run: python migrate.py

Safe to run multiple times — skips columns that already exist.
"""

import os
from sqlalchemy import create_engine, text, inspect
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./qrmenu_dev.db")
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
)

# Each migration: (table, column, sql_type, default_value_or_None)
MIGRATIONS = [
    # restaurants
    ("restaurants", "google_review_url",  "TEXT",    None),
    ("restaurants", "chef_pick",          "TEXT",    None),
    ("restaurants", "wait_time_mins",     "INTEGER", None),
    ("restaurants", "loyalty_threshold",  "INTEGER", "5"),
    ("restaurants", "loyalty_reward",     "TEXT",    None),
    ("restaurants", "address",            "TEXT",    None),
    ("restaurants", "phone",              "TEXT",    None),
    ("restaurants", "opening_hours",      "TEXT",    None),
    # menu_items
    ("menu_items",  "is_jain",            "BOOLEAN", "0"),
    ("menu_items",  "is_halal",           "BOOLEAN", "1"),
    ("menu_items",  "prep_time_mins",     "INTEGER", None),
    ("menu_items",  "variants",           "JSON",    None),
    ("menu_items",  "is_active",          "BOOLEAN", "1"),
    ("menu_items",  "updated_at",         "DATETIME",None),
    # order_items
    ("order_items", "variant_selection",  "JSON",    None),
    # orders
    ("orders",      "source",             "TEXT",    "'dine_in'"),
    ("orders",      "special_instructions","TEXT",   None),
    ("orders",      "completed_at",       "DATETIME", None),
    # customers
    ("customers",   "total_spend",        "REAL",    "0.0"),
    # categories
    ("categories",  "is_active",          "BOOLEAN", "1"),
]


def column_exists(conn, table, column):
    if DATABASE_URL.startswith("sqlite"):
        result = conn.execute(text(f"PRAGMA table_info({table})"))
        return any(row[1] == column for row in result)
    else:
        result = conn.execute(text(
            "SELECT column_name FROM information_schema.columns "
            f"WHERE table_name='{table}' AND column_name='{column}'"
        ))
        return result.fetchone() is not None


def table_exists(conn, table):
    if DATABASE_URL.startswith("sqlite"):
        result = conn.execute(
            text("SELECT name FROM sqlite_master WHERE type='table' AND name=:t"),
            {"t": table}
        )
        return result.fetchone() is not None
    else:
        result = conn.execute(text(
            "SELECT table_name FROM information_schema.tables WHERE table_name=:t"
        ), {"t": table})
        return result.fetchone() is not None


def run():
    # First create all new tables (users, special_offers, reviews)
    from app.models import Base
    Base.metadata.create_all(bind=engine)
    print("✓ New tables created (users, special_offers, reviews if not exist)")

    with engine.connect() as conn:
        added   = []
        skipped = []
        for table, column, col_type, default in MIGRATIONS:
            if not table_exists(conn, table):
                skipped.append(f"{table} (table missing)")
                continue
            if column_exists(conn, table, column):
                skipped.append(f"{table}.{column}")
                continue
            sql = f"ALTER TABLE {table} ADD COLUMN {column} {col_type}"
            if default:
                sql += f" DEFAULT {default}"
            conn.execute(text(sql))
            added.append(f"{table}.{column}")
        conn.commit()

    print(f"\n── Migration complete ──────────────────────")
    if added:
        print(f"✅  Added   ({len(added)}): {', '.join(added)}")
    if skipped:
        print(f"⏭   Skipped ({len(skipped)}): already exist")
    print()


if __name__ == "__main__":
    run()
