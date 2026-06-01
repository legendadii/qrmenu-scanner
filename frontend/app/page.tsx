'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { getMenu, placeOrder, resolveImageUrl, MenuResponse, PlaceOrderBody, SLUG } from '@/lib/api';
import { parseUTC } from '@/lib/utils';
const API = 'http://localhost:8000';
import { MenuItem, CartState, DietaryFilter, Variant, BottomTab } from '@/lib/types';

import { Header, WaitTimeBanner }               from '@/components/menu/header';
import { SpecialOffersBanner, ChefPick, WelcomeBackBanner } from '@/components/menu/banners';
import { SearchBar, DietaryFilters }            from '@/components/menu/search-filters';
import { CategoryTabs }                         from '@/components/menu/category-tabs';
import { MenuItemCard }                         from '@/components/menu/menu-item-card';
import { VariantSheet }                         from '@/components/menu/variant-sheet';
import { CartBar }                              from '@/components/menu/cart-bar';
import { CartDrawer }                           from '@/components/menu/cart-drawer';
import { OrderSuccess }                         from '@/components/menu/order-success';
import { BottomNav }                            from '@/components/menu/bottom-nav';
import { OrdersTab }                            from '@/components/menu/orders-tab';
import { AccountTab }                           from '@/components/menu/account-tab';

interface PastOrder {
  id: number; items: { name: string; qty: number; price: number }[];
  total: number; status: string; tableNumber: string; time: string;
}

export default function MenuPage() {
  // ── WhatsApp gate ─────────────────────────────────────────
  const [whatsappGate,    setWhatsappGate]    = useState(true);
  const [gatePhone,       setGatePhone]       = useState('');
  const [gateError,       setGateError]       = useState('');
  const [customerPhone,   setCustomerPhone]   = useState('');

  useEffect(() => {
    const saved = sessionStorage.getItem('qr_phone');
    if (saved) { setCustomerPhone(saved); setWhatsappGate(false); }
  }, []);

  function handleGateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const digits = gatePhone.replace(/\D/g, '');
    if (digits.length < 10) { setGateError('Enter a valid 10-digit number'); return; }
    sessionStorage.setItem('qr_phone', digits);
    setCustomerPhone(digits);
    setWhatsappGate(false);
  }

  const [activeTab,           setActiveTab]           = useState<BottomTab>('menu');
  const [searchQuery,         setSearchQuery]         = useState('');
  const [dietaryFilter,       setDietaryFilter]       = useState<DietaryFilter>('all');
  const [activeCategory,      setActiveCategory]      = useState('');
  const [cart,                setCart]                = useState<CartState>({});
  const [isCartOpen,          setIsCartOpen]          = useState(false);
  const [selectedItem,        setSelectedItem]        = useState<MenuItem | null>(null);
  const [isVariantSheetOpen,  setIsVariantSheetOpen]  = useState(false);
  const [orderPlaced,         setOrderPlaced]         = useState(false);
  const [orderDetails,        setOrderDetails]        = useState<{
    orderId: number; total: number; tableNumber: string; hasWhatsapp: boolean;
  } | null>(null);
  const [isReturningCustomer, setIsReturningCustomer] = useState(false);
  const [pastOrders,          setPastOrders]          = useState<PastOrder[]>([]);
  const [menuData,            setMenuData]            = useState<MenuResponse | null>(null);

  const categoryRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  // ── Fetch order history from backend by phone ─────────────
  const fetchOrderHistory = useCallback((phone: string) => {
    if (!phone || phone === 'guest') return;
    fetch(`${API}/api/menu/${SLUG}/orders/history?whatsapp=${phone}`)
      .then(r => r.json())
      .then((orders: { id: number; status: string; total_amount: number; table_number: string; created_at: string; items: { name: string; qty: number; price: number }[] }[]) => {
        setPastOrders(orders.map(o => ({
          id:          o.id,
          items:       o.items,
          total:       o.total_amount,
          status:      o.status,
          tableNumber: o.table_number,
          time:        parseUTC(o.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        })));
      }).catch(() => {});
  }, []);

  // Load order history once phone is known
  useEffect(() => {
    if (customerPhone && customerPhone !== 'guest') fetchOrderHistory(customerPhone);
  }, [customerPhone, fetchOrderHistory]);

  // ── Load menu from backend ────────────────────────────────
  const normalizeMenu = (data: MenuResponse): MenuResponse => ({
    ...data,
    categories: data.categories.map(cat => ({
      ...cat,
      items: cat.items.map(item => ({
        ...item,
        image_url: resolveImageUrl(item.image_url),
      })),
    })),
  });

  useEffect(() => {
    getMenu().then(data => {
      setMenuData(normalizeMenu(data));
      if (data.categories.length > 0) setActiveCategory(data.categories[0].name);
    }).catch(() => {});
  }, []);

  // Poll availability every 10s so sold-out changes reflect immediately
  useEffect(() => {
    const id = setInterval(() => {
      getMenu().then(data => setMenuData(normalizeMenu(data))).catch(() => {});
    }, 10000);
    return () => clearInterval(id);
  }, []);

  // ── Filters ─────────────────────────────────────────────────
  const filterItems = useCallback((items: MenuItem[]) => {
    return items.filter((item) => {
      if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase()))
        return false;
      if (dietaryFilter === 'veg'   && !item.is_veg)   return false;
      if (dietaryFilter === 'jain'  && !item.is_jain)  return false;
      if (dietaryFilter === 'halal' && !item.is_halal) return false;
      return true;
    });
  }, [searchQuery, dietaryFilter]);

  const visibleCategories = (menuData?.categories ?? []).filter(
    (cat) => filterItems(cat.items as unknown as MenuItem[]).length > 0
  );

  // ── IntersectionObserver for active category tab ─────────────
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const name = entry.target.getAttribute('data-category');
            if (name) setActiveCategory(name);
          }
        });
      },
      { rootMargin: '-50% 0px -50% 0px' }
    );
    Object.values(categoryRefs.current).forEach((ref) => {
      if (ref) observer.observe(ref);
    });
    return () => observer.disconnect();
  }, [visibleCategories]);

  const handleCategoryClick = (category: string) => {
    const ref = categoryRefs.current[category];
    if (ref) {
      const top = ref.getBoundingClientRect().top + window.pageYOffset - 130;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  // ── Cart ─────────────────────────────────────────────────────
  const addToCart = (item: MenuItem) => {
    const key = `${item.id}`;
    setCart((prev) => ({
      ...prev,
      [key]: { item, qty: (prev[key]?.qty || 0) + 1, unitPrice: item.price },
    }));
  };

  const addVariantToCart = (
    item: MenuItem,
    selection: { portion?: Variant; spice?: Variant; addons?: Variant[]; special_instructions?: string },
    totalPrice: number
  ) => {
    const key = `${item.id}-${selection.portion?.name || ''}-${selection.spice?.name || ''}-${
      selection.addons?.map((a) => a.name).join(',') || ''
    }`;
    setCart((prev) => ({
      ...prev,
      [key]: { item, qty: (prev[key]?.qty || 0) + 1, variantSelection: selection, unitPrice: totalPrice },
    }));
  };

  const updateQuantity = (key: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => { const next = { ...prev }; delete next[key]; return next; });
    } else {
      setCart((prev) => ({ ...prev, [key]: { ...prev[key], qty } }));
    }
  };

  const handleCustomize = (item: MenuItem) => {
    setSelectedItem(item);
    setIsVariantSheetOpen(true);
  };

  // ── Reorder ──────────────────────────────────────────────────
  const handleReorder = () => {
    setIsReturningCustomer(false);
  };

  // ── Place order ──────────────────────────────────────────────
  const handlePlaceOrder = async (tableNumber: string, whatsappNumber: string = customerPhone) => {
    const subtotal = Object.values(cart).reduce((s, i) => s + i.unitPrice * i.qty, 0);
    const tax      = Math.round(subtotal * 0.05);

    const body: PlaceOrderBody = {
      table_number:   tableNumber,
      customer_name:  'Guest',
      customer_phone: whatsappNumber.length >= 10 ? whatsappNumber : undefined,
      source:         'dine_in',
      items: Object.values(cart).map(ci => ({
        menu_item_id:      ci.item.id,
        quantity:          ci.qty,
        unit_price:        ci.unitPrice,
        variant_selection: null,
      })),
    };

    let orderId = Math.floor(Math.random() * 1000) + 1000;
    try {
      const res = await placeOrder(body);
      orderId = res.id ?? res.order_id ?? orderId;
    } catch { /* fallback to local id */ }

    const newOrder: PastOrder = {
      id:    orderId,
      items: Object.values(cart).map(ci => ({ name: ci.item.name, qty: ci.qty, price: ci.unitPrice })),
      total: subtotal + tax,
      status: 'pending',
      tableNumber,
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };
    setPastOrders(prev => [newOrder, ...prev]);
    setOrderDetails({ orderId, total: newOrder.total, tableNumber, hasWhatsapp: whatsappNumber.length >= 10 });
    setOrderPlaced(true);
    setIsCartOpen(false);
  };

  // ── Order More ───────────────────────────────────────────────
  const handleOrderMore = () => {
    setOrderPlaced(false);
    setOrderDetails(null);
    setCart({});
    setActiveTab('menu');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── Derived counts ───────────────────────────────────────────
  const cartItemCount   = Object.values(cart).reduce((s, i) => s + i.qty, 0);
  const activeOrderCount = pastOrders.filter(
    (o) => ['pending','confirmed','preparing'].includes(o.status)
  ).length;

  // ── Tab change — if cart tab tapped, open drawer ─────────────
  const handleTabChange = (tab: BottomTab) => {
    if (tab === 'cart' && cartItemCount > 0) {
      setIsCartOpen(true);
      return;
    }
    setActiveTab(tab);
  };

  const restName = menuData?.name ?? 'Restaurant';

  // ── Success screen ───────────────────────────────────────────
  // ── WhatsApp gate screen ─────────────────────────────────
  if (whatsappGate) return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">🍽️</div>
          <h1 className="text-2xl font-bold text-foreground">{menuData?.name ?? 'Welcome'}</h1>
          <p className="text-muted-foreground mt-2 text-sm">Enter your WhatsApp number to view the menu</p>
          <p className="text-muted-foreground text-xs mt-1">We'll send order updates on WhatsApp</p>
        </div>
        <form onSubmit={handleGateSubmit} className="space-y-4">
          <div>
            <div className="flex rounded-xl overflow-hidden border border-border focus-within:border-accent">
              <span className="bg-muted px-4 flex items-center text-muted-foreground text-sm font-medium">+91</span>
              <input
                type="tel"
                value={gatePhone}
                onChange={e => { setGatePhone(e.target.value); setGateError(''); }}
                className="flex-1 bg-background text-foreground px-4 py-3 focus:outline-none text-base"
                placeholder="98765 43210"
                maxLength={10}
                autoFocus
              />
            </div>
            {gateError && <p className="text-red-400 text-xs mt-1 px-1">{gateError}</p>}
          </div>
          <button
            type="submit"
            className="w-full bg-accent hover:bg-accent/90 text-accent-foreground font-semibold rounded-xl py-3 text-base transition-colors"
          >
            View Menu →
          </button>
          <button
            type="button"
            onClick={() => { sessionStorage.setItem('qr_phone','guest'); setCustomerPhone('guest'); setWhatsappGate(false); }}
            className="w-full text-muted-foreground text-sm py-2"
          >
            Skip for now
          </button>
        </form>
        <p className="text-center text-muted-foreground text-xs mt-6">
          Your number is only used for order updates. No spam.
        </p>
      </div>
    </div>
  );

  if (orderPlaced && orderDetails) {
    return (
      <>
        <Header restaurantName={restName} tableNumber="T5" />
        <OrderSuccess
          orderId={orderDetails.orderId}
          total={orderDetails.total}
          tableNumber={orderDetails.tableNumber}
          hasWhatsapp={orderDetails.hasWhatsapp}
          loyaltyThreshold={menuData?.loyalty_threshold ?? 5}
          loyaltyReward={menuData?.loyalty_reward ?? 'Free Dessert'}
          googleReviewUrl={menuData?.google_review_url ?? ''}
          restaurantName={restName}
          onOrderMore={handleOrderMore}
        />
        <BottomNav
          activeTab="orders"
          onTabChange={handleTabChange}
          cartCount={0}
          orderCount={activeOrderCount}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-background">

      {/* ── Sticky header ──────────────────────────────────── */}
      <Header restaurantName={restName} tableNumber="T5" />

      {/* ── Tab content ────────────────────────────────────── */}
      {activeTab === 'menu' && (
        <div className="pb-20">
          {/* Wait time banner */}
          {menuData?.wait_time_mins && (
            <WaitTimeBanner waitTimeMinutes={menuData.wait_time_mins} />
          )}

          {/* Special offers */}
          <SpecialOffersBanner offers={(menuData?.special_offers ?? []) as Parameters<typeof SpecialOffersBanner>[0]['offers']} />

          {/* Welcome back */}
          {isReturningCustomer && (
            <WelcomeBackBanner
              lastOrderItems={[]}
              onReorder={handleReorder}
            />
          )}

          {/* Chef's pick */}
          {menuData?.chef_pick && <ChefPick text={menuData.chef_pick} />}

          {/* Search */}
          <SearchBar value={searchQuery} onChange={setSearchQuery} />

          {/* Dietary filters */}
          <DietaryFilters activeFilter={dietaryFilter} onFilterChange={setDietaryFilter} />

          {/* Category tabs */}
          <CategoryTabs
            categories={visibleCategories.map((c) => c.name)}
            activeCategory={activeCategory}
            onCategoryClick={handleCategoryClick}
          />

          {/* Menu items */}
          <div className="px-4 pt-4 space-y-6">
            {visibleCategories.map((category) => {
              const items = filterItems(category.items);
              if (items.length === 0) return null;
              return (
                <div
                  key={category.id}
                  ref={(el) => { categoryRefs.current[category.name] = el; }}
                  data-category={category.name}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-[3px] h-4 bg-accent rounded-r" />
                    <h2 className="text-[10px] text-muted-foreground uppercase tracking-widest font-medium">
                      {category.name}
                    </h2>
                  </div>
                  <div className="space-y-3">
                    {items.map((item) => {
                      const cartKey  = `${item.id}`;
                      const cartItem = cart[cartKey];
                      return (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          categoryName={category.name}
                          cartItem={cartItem}
                          onAdd={() => addToCart(item)}
                          onCustomize={() => handleCustomize(item)}
                          onQuantityChange={(qty) => updateQuantity(cartKey, qty)}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <OrdersTab
          currentCart={cart}
          placedOrders={pastOrders}
          onReorderCart={(items) => setCart(items)}
          onOpenCart={() => setIsCartOpen(true)}
        />
      )}

      {activeTab === 'account' && (
        <AccountTab
          restaurantName={restName}
          loyaltyThreshold={menuData?.loyalty_threshold ?? 5}
          loyaltyReward={menuData?.loyalty_reward ?? 'Free Dessert'}
          visitCount={pastOrders.length}
        />
      )}

      {/* ── Variant sheet ───────────────────────────────────── */}
      {selectedItem && (
        <VariantSheet
          item={selectedItem}
          isOpen={isVariantSheetOpen}
          onClose={() => { setIsVariantSheetOpen(false); setSelectedItem(null); }}
          onAddToCart={(selection, totalPrice) =>
            addVariantToCart(selectedItem, selection, totalPrice)
          }
        />
      )}

      {/* ── Cart drawer ─────────────────────────────────────── */}
      <CartDrawer
        cart={cart}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onQuantityChange={updateQuantity}
        onPlaceOrder={handlePlaceOrder}
      />

      {/* ── Bottom nav — replaces old floating cart bar ──────── */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        cartCount={cartItemCount}
        orderCount={activeOrderCount}
      />

    </div>
  );
}
