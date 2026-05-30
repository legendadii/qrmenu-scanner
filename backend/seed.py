"""
Seed a demo restaurant with full menu and staff accounts.
This is the 2-minute cold-email demo setup.

Usage:
  python seed.py                      → creates spice-garden demo
  python seed.py --slug my-restaurant → creates with custom slug

What it does:
  1. POSTs to /api/admin/restaurants with full menu + users
  2. Prints login credentials and menu URL
  3. Run once per restaurant at onboarding

Customise the RESTAURANT dict below for each new client.
Change name, slug, primary_color, and items to match their real menu.
"""

import sys
import requests

ADMIN_KEY = "dev-secret-change-this"
BASE_URL  = "http://localhost:8000"

RESTAURANT = {
    "slug":              "spice-garden",
    "name":              "Spice Garden",
    "primary_color":     "#E63946",
    "google_review_url": "https://g.page/r/YOUR_GOOGLE_PLACE_ID/review",
    "chef_pick":         "Today's special: Fresh Mutton Biryani — limited 20 portions!",
    "loyalty_threshold": 5,
    "loyalty_reward":    "Free Starter on your 5th visit!",
    "address":           "MG Road, Indore, MP 452001",
    "phone":             "+91 98765 43210",
    "opening_hours":     "11:00 AM – 11:00 PM",

    # Staff accounts — share these with the owner
    "users": [
        {"username": "owner",  "password": "owner123",  "role": "owner"},
        {"username": "chef1",  "password": "chef123",   "role": "chef"},
    ],

    "categories": [
        {
            "name": "Starters", "display_order": 0,
            "items": [
                {
                    "name": "Paneer Tikka", "price": 220, "is_veg": True,
                    "is_jain": True, "is_halal": True, "prep_time_mins": 15,
                    "description": "Marinated cottage cheese grilled in tandoor",
                    "image_url": "/static/images/paneer-tikka.png",
                    "variants": {
                        "spice":  [{"name": "Mild"}, {"name": "Medium"}, {"name": "Extra Spicy"}],
                        "addons": [{"name": "Extra Mint Chutney", "price": 20}],
                    },
                },
                {
                    "name": "Chicken 65", "price": 260, "is_veg": False,
                    "is_jain": False, "is_halal": True, "prep_time_mins": 12,
                    "description": "Crispy spiced chicken, South Indian style",
                    "image_url": "/static/images/chicken-65.png",
                    "variants": {
                        "spice": [{"name": "Medium"}, {"name": "Extra Spicy"}],
                    },
                },
                {
                    "name": "Veg Spring Rolls", "price": 160, "is_veg": True,
                    "is_jain": True, "is_halal": True, "prep_time_mins": 10,
                    "description": "Crispy rolls with mixed vegetable filling",
                    "image_url": "/static/images/spring-rolls.png",
                    "variants": None,
                },
                {
                    "name": "Seekh Kebab", "price": 280, "is_veg": False,
                    "is_jain": False, "is_halal": True, "prep_time_mins": 18,
                    "description": "Minced mutton with spices on skewer",
                    "image_url": "/static/images/seekh-kebab.png",
                    "variants": {
                        "portions": [{"name": "4 pcs", "price": 280}, {"name": "8 pcs", "price": 520}],
                    },
                },
            ],
        },
        {
            "name": "Main Course", "display_order": 1,
            "items": [
                {
                    "name": "Dal Makhani", "price": 200, "is_veg": True,
                    "is_jain": False, "is_halal": True, "prep_time_mins": 8,
                    "description": "Slow-cooked black lentils in butter and cream",
                    "image_url": "/static/images/dal-makhani.png",
                    "variants": {
                        "portions": [{"name": "Half", "price": 140}, {"name": "Full", "price": 200}],
                    },
                },
                {
                    "name": "Butter Chicken", "price": 320, "is_veg": False,
                    "is_jain": False, "is_halal": True, "prep_time_mins": 10,
                    "description": "Tender chicken in rich tomato-cream gravy",
                    "image_url": "/static/images/butter-chicken.png",
                    "variants": {
                        "spice":    [{"name": "Mild"}, {"name": "Medium"}, {"name": "Spicy"}],
                        "portions": [{"name": "Half", "price": 220}, {"name": "Full", "price": 320}],
                        "addons":   [{"name": "Extra Gravy", "price": 30}],
                    },
                },
                {
                    "name": "Chicken Biryani", "price": 300, "is_veg": False,
                    "is_jain": False, "is_halal": True, "prep_time_mins": 25,
                    "description": "Hyderabadi-style dum biryani, slow cooked",
                    "image_url": "/static/images/chicken-biryani.png",
                    "variants": {
                        "portions": [{"name": "Half", "price": 200}, {"name": "Full", "price": 300}],
                        "addons":   [{"name": "Extra Raita", "price": 30}],
                    },
                },
                {
                    "name": "Palak Paneer", "price": 240, "is_veg": True,
                    "is_jain": False, "is_halal": True, "prep_time_mins": 10,
                    "description": "Cottage cheese in spiced spinach gravy",
                    "image_url": "/static/images/palak-paneer.png",
                    "variants": {
                        "portions": [{"name": "Half", "price": 160}, {"name": "Full", "price": 240}],
                    },
                },
                {
                    "name": "Veg Biryani", "price": 220, "is_veg": True,
                    "is_jain": True, "is_halal": True, "prep_time_mins": 20,
                    "description": "Fragrant basmati with seasonal vegetables",
                    "image_url": "/static/images/veg-biryani.png",
                    "variants": {
                        "portions": [{"name": "Half", "price": 150}, {"name": "Full", "price": 220}],
                    },
                },
            ],
        },
        {
            "name": "Breads", "display_order": 2,
            "items": [
                {"name": "Butter Naan",    "price": 40,  "is_veg": True, "is_jain": False, "is_halal": True, "prep_time_mins": 5,  "image_url": "/static/images/butter-naan.png",    "variants": None},
                {"name": "Garlic Naan",    "price": 50,  "is_veg": True, "is_jain": False, "is_halal": True, "prep_time_mins": 5,  "image_url": "/static/images/garlic-naan.png",    "variants": None},
                {"name": "Laccha Paratha", "price": 45,  "is_veg": True, "is_jain": True,  "is_halal": True, "prep_time_mins": 6,  "image_url": "/static/images/laccha-paratha.png", "variants": None},
                {"name": "Tandoori Roti",  "price": 30,  "is_veg": True, "is_jain": True,  "is_halal": True, "prep_time_mins": 4,  "image_url": "/static/images/tandoori-roti.png",  "variants": None},
            ],
        },
        {
            "name": "Drinks", "display_order": 3,
            "items": [
                {"name": "Sweet Lassi",  "price": 80,  "is_veg": True, "is_jain": True, "is_halal": True, "prep_time_mins": 3, "description": "Chilled yogurt drink",           "image_url": "/static/images/sweet-lassi.png",  "variants": None},
                {"name": "Mango Shake",  "price": 120, "is_veg": True, "is_jain": True, "is_halal": True, "prep_time_mins": 4, "description": "Fresh mango blended with milk", "image_url": "/static/images/mango-shake.png",  "variants": None},
                {"name": "Cold Coffee",  "price": 110, "is_veg": True, "is_jain": True, "is_halal": True, "prep_time_mins": 4, "description": None,                            "image_url": "/static/images/cold-coffee.png",  "variants": None},
                {"name": "Masala Chaas", "price": 60,  "is_veg": True, "is_jain": True, "is_halal": True, "prep_time_mins": 2, "description": "Spiced buttermilk",             "image_url": "/static/images/masala-chaas.png", "variants": None},
            ],
        },
        {
            "name": "Desserts", "display_order": 4,
            "items": [
                {
                    "name": "Gulab Jamun", "price": 90, "is_veg": True, "is_jain": True, "is_halal": True,
                    "prep_time_mins": 3, "description": "Soft milk-solid balls in sugar syrup",
                    "image_url": "/static/images/gulab-jamun.png",
                    "variants": {"portions": [{"name": "2 pcs", "price": 90}, {"name": "4 pcs", "price": 160}]},
                },
                {
                    "name": "Kulfi", "price": 100, "is_veg": True, "is_jain": True, "is_halal": True,
                    "prep_time_mins": 2, "description": "Traditional Indian ice cream, malai and pista",
                    "image_url": "/static/images/kulfi.png", "variants": None,
                },
            ],
        },
    ],
}

# Override slug from command line if provided
for arg in sys.argv[1:]:
    if arg.startswith("--slug="):
        RESTAURANT["slug"] = arg.split("=")[1]

resp = requests.post(
    f"{BASE_URL}/api/admin/restaurants",
    json=RESTAURANT,
    headers={"x-api-key": ADMIN_KEY},
)

if resp.status_code == 201:
    data = resp.json()
    slug = RESTAURANT["slug"]
    print(f"\n✅  Restaurant created: {RESTAURANT['name']}")
    print(f"\n   Customer menu   →  {BASE_URL}/menu/{slug}")
    print(f"   Kitchen screen  →  {BASE_URL}/kitchen   (login: chef1 / chef123)")
    print(f"   Owner dashboard →  {BASE_URL}/owner     (login: owner / owner123)")
    print(f"\n   ⚠️  Change passwords immediately in production!")
    print()
elif resp.status_code == 409:
    print(f"\n⚠️   Slug '{RESTAURANT['slug']}' already exists.")
    print("     Change the slug or delete the existing restaurant first.\n")
else:
    print(f"\n❌  Error {resp.status_code}: {resp.text}\n")
