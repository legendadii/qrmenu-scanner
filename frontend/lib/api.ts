const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';
export const SLUG = 'spice-garden';

// Resolve relative image URLs from backend to absolute URLs
export function resolveImageUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  return `${BASE}${url}`;
}

function authHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('qr_token') : null;
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
               : { 'Content-Type': 'application/json' };
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: authHeaders(),
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? res.statusText);
  }
  return res.json();
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export const login = (username: string, password: string) =>
  req<{ access_token: string; role: string }>('POST', '/api/auth/login',
    new URLSearchParams({ username, password, grant_type: 'password' }).toString()
    // FastAPI OAuth2 expects form data — use fetch directly
  );

export async function loginForm(username: string, password: string) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, slug: SLUG }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Login failed' }));
    const detail = err.detail;
    const message = Array.isArray(detail)
      ? detail.map((e: { msg: string }) => e.msg).join(', ')
      : (detail ?? 'Login failed');
    throw new Error(message);
  }
  return res.json() as Promise<{ access_token: string; role: string }>;
}

export const getMe = () => req<{ username: string; role: string }>('GET', '/api/auth/me');

export const changePassword = (current: string, newPassword: string) =>
  req('PATCH', '/api/auth/password', { current_password: current, new_password: newPassword });

// ── Customer menu ─────────────────────────────────────────────────────────────
export const getMenu = () => req<MenuResponse>('GET', `/api/menu/${SLUG}`);
export const placeOrder = (body: PlaceOrderBody) =>
  req<{ id: number; order_id?: number; status: string }>('POST', `/api/menu/${SLUG}/order`, body);
export const getOrderStatus = (orderId: number) =>
  req<{ status: string; estimated_minutes: number }>('GET', `/api/menu/${SLUG}/order/${orderId}/status`);
export const submitReview = (body: ReviewBody) =>
  req('POST', `/api/menu/${SLUG}/review`, body);

// ── Kitchen ───────────────────────────────────────────────────────────────────
export const getKitchenOrders = () =>
  req<KitchenOrder[]>('GET', `/api/kitchen/${SLUG}/orders`);
export const updateOrderStatus = (orderId: number, status: string) =>
  req('PATCH', `/api/kitchen/${SLUG}/orders/${orderId}/status`, { status });
export const toggleItemAvailability = (itemId: number, isAvailable: boolean) =>
  req('PATCH', `/api/kitchen/${SLUG}/items/${itemId}/availability`, { is_available: isAvailable });

// ── Owner ─────────────────────────────────────────────────────────────────────
export const getOwnerAnalytics = (period = 'today') =>
  req<OwnerAnalytics>('GET', `/api/owner/${SLUG}/analytics?period=${period}`);
export const getRevenueSources = () =>
  req<RevenueSource[]>('GET', `/api/owner/${SLUG}/revenue-sources`);
export const getOwnerOrders = (status?: string) =>
  req<OwnerOrder[]>('GET', `/api/owner/${SLUG}/orders${status ? `?status=${status}` : ''}`);
export const getOwnerCustomers = () =>
  req<OwnerCustomer[]>('GET', `/api/owner/${SLUG}/customers`);
export const getOwnerMenu = () =>
  req<OwnerMenuItem[]>('GET', `/api/owner/${SLUG}/menu`);
export const updateMenuItem = (itemId: number, body: Partial<OwnerMenuItem>) =>
  req('PATCH', `/api/owner/${SLUG}/menu/items/${itemId}`, body);
export const addMenuItem = (body: Partial<OwnerMenuItem>) =>
  req<OwnerMenuItem>('POST', `/api/owner/${SLUG}/menu/items`, body);
export const deleteMenuItem = (itemId: number) =>
  req('DELETE', `/api/owner/${SLUG}/menu/items/${itemId}`);
export const getOwnerReviews = () =>
  req<ReviewSummary>('GET', `/api/owner/${SLUG}/reviews/summary`);
export const updateSettings = (body: Partial<RestaurantSettings>) =>
  req('PATCH', `/api/owner/${SLUG}/settings`, body);

// ── Types ─────────────────────────────────────────────────────────────────────
export interface MenuResponse {
  id: number;
  slug: string;
  name: string;
  logo_url: string | null;
  primary_color: string;
  chef_pick: string | null;
  wait_time_mins: number | null;
  google_review_url: string | null;
  loyalty_threshold: number;
  loyalty_reward: string;
  address: string | null;
  phone: string | null;
  categories: { id: number; name: string; display_order: number; items: MenuItem[] }[];
  special_offers: SpecialOffer[];
}
export interface MenuItem {
  id: number; name: string; description: string | null;
  price: number; image_url: string | null;
  is_veg: boolean; is_jain: boolean; is_halal: boolean;
  is_available: boolean; is_bestseller: boolean;
  prep_time_mins: number; orders_today: number;
  variants: { spice?: { name: string }[]; portions?: { name: string; price: number }[]; addons?: { name: string; price: number }[] } | null;
}
export interface SpecialOffer { id: number; label: string; title: string; subtitle?: string; color: string }
export interface PlaceOrderBody {
  table_number: string; customer_name: string; customer_phone?: string;
  source: 'dine_in' | 'takeaway' | 'delivery';
  items: { menu_item_id: number; quantity: number; unit_price: number; variant_selection?: unknown }[];
}
export interface ReviewBody { order_id?: number; rating: number; comment?: string; reviewer_name?: string }
export interface KitchenOrder {
  id: number; table_number: string; status: string;
  total_amount: number; age_seconds: number; source: string;
  items: { name: string; qty: number; price: number; variant_selection?: unknown }[];
}
export interface OwnerAnalytics {
  revenue: number; orders: number; avg_order_value: number; new_customers: number;
  top_items: { name: string; orders: number; revenue: number }[];
  peak_hours: { hour: string; orders: number }[];
  last7days: { date: string; revenue: number }[];
}
export interface RevenueSource { source: string; orders: number; revenue: number }
export interface OwnerOrder {
  id: number; table_number: string; status: string;
  total_amount: number; source: string; created_at: string;
  customer_name: string; items_summary: string; item_count: number;
}
export interface OwnerCustomer {
  id: number; name: string; phone: string; visits: number;
  total_spent: number; last_visit: string; is_vip: boolean;
}
export interface OwnerMenuItem {
  id: number; name: string; description: string | null;
  price: number; image_url: string | null; category: string; category_id: number;
  is_veg: boolean; is_jain: boolean; is_halal: boolean;
  is_available: boolean; is_bestseller: boolean; prep_time_mins: number;
}
export interface ReviewSummary {
  avg_rating: number; total_reviews: number;
  rating_breakdown: { stars: number; count: number }[];
  recent: { id: number; rating: number; comment: string; reviewer_name: string; created_at: string }[];
}
export interface RestaurantSettings { name: string; tagline: string; address: string; wait_time_mins: number }
