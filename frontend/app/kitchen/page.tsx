'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { getKitchenOrders, updateOrderStatus, toggleItemAvailability, resolveImageUrl } from '@/lib/api';
import { LoginGate } from '@/components/menu/login-gate';
import { parseUTC } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed';
type SortMode    = 'priority' | 'pending' | 'confirmed' | 'preparing' | 'ready' | 'oldest' | 'newest';

interface OrderItem {
  name:              string;
  quantity:          number;
  price:             number;
  variant_selection?: {
    portion?:              { name: string };
    spice?:                { name: string };
    addons?:               { name: string }[];
    special_instructions?: string;
  };
}

interface KitchenOrder {
  id:           number;
  table_number: string;
  status:       OrderStatus;
  total_amount: number;
  items:        OrderItem[];
  age_seconds:  number;
}

interface MenuItem {
  id:           number;
  name:         string;
  category:     string;
  price:        number;
  is_available: boolean;
  emoji:        string;
  image_url:    string;
}

// ── Mock data ─────────────────────────────────────────────────────────────────

const INITIAL_ORDERS: KitchenOrder[] = [
  {
    id: 1043, table_number: 'T3', status: 'pending',
    total_amount: 480, age_seconds: 90,
    items: [
      { name: 'Paneer Tikka', qty: 2, price: 220,
        variant_selection: { spice: { name: 'Extra Spicy' },
          addons: [{ name: 'Extra Mint Chutney' }],
          special_instructions: 'Not too salty please, make extra crispy' } },
      { name: 'Butter Naan', qty: 4, price: 40 },
    ],
  },
  {
    id: 1042, table_number: 'T7', status: 'confirmed',
    total_amount: 620, age_seconds: 480,
    items: [
      { name: 'Butter Chicken', qty: 1, price: 320,
        variant_selection: { portion: { name: 'Full' }, spice: { name: 'Mild' } } },
      { name: 'Dal Makhani', qty: 1, price: 200,
        variant_selection: { portion: { name: 'Half' } } },
      { name: 'Garlic Naan', qty: 2, price: 50 },
    ],
  },
  {
    id: 1041, table_number: 'T1', status: 'preparing',
    total_amount: 860, age_seconds: 980,
    items: [
      { name: 'Chicken Biryani', qty: 2, price: 300,
        variant_selection: { portion: { name: 'Full' }, addons: [{ name: 'Extra Raita' }] } },
      { name: 'Sweet Lassi', qty: 2, price: 80 },
    ],
  },
  {
    id: 1040, table_number: 'T5', status: 'ready',
    total_amount: 370, age_seconds: 1440,
    items: [
      { name: 'Seekh Kebab', qty: 1, price: 280,
        variant_selection: { portion: { name: '4 pcs' } } },
      { name: 'Masala Chaas', qty: 1, price: 60 },
    ],
  },
  {
    id: 1039, table_number: 'T2', status: 'completed',
    total_amount: 540, age_seconds: 2400,
    items: [
      { name: 'Veg Biryani', qty: 2, price: 220,
        variant_selection: { portion: { name: 'Full' } } },
      { name: 'Gulab Jamun', qty: 2, price: 90 },
    ],
  },
];

const MENU_ITEMS: MenuItem[] = [
  { id:1,  name:'Paneer Tikka',    category:'Starters',    price:220, is_available:true,  emoji:'🍢', image_url:'/images/paneer-tikka.png'    },
  { id:2,  name:'Chicken 65',      category:'Starters',    price:260, is_available:true,  emoji:'🍗', image_url:'/images/chicken-65.png'       },
  { id:3,  name:'Veg Spring Rolls',category:'Starters',    price:160, is_available:false, emoji:'🥟', image_url:'/images/spring-rolls.png'     },
  { id:4,  name:'Seekh Kebab',     category:'Starters',    price:280, is_available:true,  emoji:'🍢', image_url:'/images/seekh-kebab.png'      },
  { id:5,  name:'Dal Makhani',     category:'Main Course', price:200, is_available:true,  emoji:'🍛', image_url:'/images/dal-makhani.png'      },
  { id:6,  name:'Butter Chicken',  category:'Main Course', price:320, is_available:true,  emoji:'🍗', image_url:'/images/butter-chicken.png'   },
  { id:7,  name:'Palak Paneer',    category:'Main Course', price:240, is_available:true,  emoji:'🍛', image_url:'/images/palak-paneer.png'     },
  { id:8,  name:'Chicken Biryani', category:'Main Course', price:300, is_available:true,  emoji:'🍚', image_url:'/images/chicken-biryani.png'  },
  { id:9,  name:'Veg Biryani',     category:'Main Course', price:220, is_available:true,  emoji:'🍚', image_url:'/images/veg-biryani.png'      },
  { id:10, name:'Butter Naan',     category:'Breads',      price:40,  is_available:true,  emoji:'🫓', image_url:'/images/butter-naan.png'      },
  { id:11, name:'Garlic Naan',     category:'Breads',      price:50,  is_available:true,  emoji:'🫓', image_url:'/images/garlic-naan.png'      },
  { id:12, name:'Laccha Paratha',  category:'Breads',      price:45,  is_available:true,  emoji:'🫓', image_url:'/images/laccha-paratha.png'   },
  { id:13, name:'Sweet Lassi',     category:'Drinks',      price:80,  is_available:true,  emoji:'🥤', image_url:'/images/sweet-lassi.png'      },
  { id:14, name:'Mango Shake',     category:'Drinks',      price:120, is_available:true,  emoji:'🥤', image_url:'/images/mango-shake.png'      },
  { id:15, name:'Masala Chaas',    category:'Drinks',      price:60,  is_available:true,  emoji:'🥤', image_url:'/images/masala-chaas.png'     },
  { id:16, name:'Gulab Jamun',     category:'Desserts',    price:90,  is_available:true,  emoji:'🍮', image_url:'/images/gulab-jamun.png'      },
  { id:17, name:'Kulfi',           category:'Desserts',    price:100, is_available:true,  emoji:'🍦', image_url:'/images/kulfi.png'            },
];

// ── Status config ─────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<OrderStatus, {
  label: string; dot: string; text: string;
  nextLabel: string | null; next: OrderStatus | null;
  borderColor: string;
}> = {
  pending:   { label:'New Order',  dot:'#F59E0B', text:'#F59E0B', nextLabel:'Confirm Order →',   next:'confirmed',  borderColor:'rgba(245,158,11,0.35)'  },
  confirmed: { label:'Confirmed',  dot:'#3B82F6', text:'#3B82F6', nextLabel:'Start Preparing →', next:'preparing',  borderColor:'rgba(59,130,246,0.35)'  },
  preparing: { label:'Preparing',  dot:'#E63946', text:'#E63946', nextLabel:'Mark Ready →',      next:'ready',      borderColor:'rgba(230,57,70,0.35)'   },
  ready:     { label:'Ready! 🎉',  dot:'#22C55E', text:'#22C55E', nextLabel:'Complete Order →',  next:'completed',  borderColor:'rgba(34,197,94,0.35)'   },
  completed: { label:'Completed',  dot:'#9A9A9A', text:'#9A9A9A', nextLabel:null,                next:null,         borderColor:'rgba(154,154,154,0.15)' },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatAge(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (s < 3600) return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  return `${Math.floor(s/3600)}h ${m%60}m`;
}

function timerColor(s: number, status: OrderStatus): string {
  if (status === 'completed') return '#9A9A9A';
  if (status === 'ready')     return '#22C55E';
  if (s > 900) return '#EF4444';
  if (s > 480) return '#F59E0B';
  return '#22C55E';
}

const STATUS_PRIORITY: Record<OrderStatus, number> = {
  pending:4, confirmed:3, preparing:2, ready:1, completed:0,
};

function sortOrders(orders: KitchenOrder[], mode: SortMode): KitchenOrder[] {
  const list = [...orders];
  switch (mode) {
    case 'priority':
      return list.sort((a,b) => {
        const pd = STATUS_PRIORITY[b.status] - STATUS_PRIORITY[a.status];
        return pd !== 0 ? pd : b.age_seconds - a.age_seconds;
      });
    case 'pending':   return list.filter(o=>o.status==='pending').concat(list.filter(o=>o.status!=='pending'));
    case 'confirmed': return list.filter(o=>o.status==='confirmed').concat(list.filter(o=>o.status!=='confirmed'));
    case 'preparing': return list.filter(o=>o.status==='preparing').concat(list.filter(o=>o.status!=='preparing'));
    case 'ready':     return list.filter(o=>o.status==='ready').concat(list.filter(o=>o.status!=='ready'));
    case 'oldest':    return list.sort((a,b) => b.age_seconds - a.age_seconds);
    case 'newest':    return list.sort((a,b) => a.age_seconds - b.age_seconds);
    default:          return list;
  }
}

// ── Order Card ────────────────────────────────────────────────────────────────

function OrderCard({ order, onStatusChange }: {
  order: KitchenOrder;
  onStatusChange: (id: number, status: OrderStatus) => void;
}) {
  const [age,     setAge]     = useState(order.age_seconds);
  const [loading, setLoading] = useState(false);
  const [open,    setOpen]    = useState(order.status !== 'completed');
  const cfg     = STATUS_CONFIG[order.status];
  const isActive = order.status !== 'completed';

  useEffect(() => {
    setAge(order.age_seconds);
  }, [order.age_seconds]);

  useEffect(() => {
    if (!isActive) return;
    const id = setInterval(() => setAge(a => a+1), 1000);
    return () => clearInterval(id);
  }, [isActive]);

  const handleNext = async () => {
    if (!cfg.next) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 400));
    onStatusChange(order.id, cfg.next);
    setLoading(false);
  };

  const tColor = timerColor(age, order.status);

  return (
    <div
      className="rounded-2xl overflow-hidden transition-all duration-200"
      style={{
        background: '#141414',
        border: `1px solid ${isActive ? cfg.borderColor : 'rgba(42,42,42,0.6)'}`,
        opacity: order.status === 'completed' ? 0.65 : 1,
      }}
    >
      {/* Card header — glass effect like Stitch */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full text-left"
        style={{
          background: 'rgba(28,28,28,0.8)',
          backdropFilter: 'blur(8px)',
          padding: '12px 16px',
          borderBottom: open ? '1px solid #2A2A2A' : 'none',
        }}
      >
        <div className="flex items-center justify-between">
          {/* Left: table + info */}
          <div className="flex items-center gap-3">
            {/* Table badge — gold like Stitch */}
            <div style={{
              background:'rgba(212,160,23,0.1)',
              border:'1px solid rgba(212,160,23,0.35)',
              borderRadius:'8px',
              padding:'4px 10px',
              fontWeight:'800',
              color:'#D4A017',
              fontSize:'14px',
              flexShrink:0,
            }}>
              {order.table_number}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span style={{fontWeight:'700',color:'#F5F5F5',fontSize:'14px'}}>
                  #{order.id}
                </span>
                {isActive && (
                  <span style={{
                    width:'8px', height:'8px', borderRadius:'50%',
                    background: cfg.dot, flexShrink:0,
                    animation:'statusPulse 2s infinite',
                    display:'inline-block',
                  }} />
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span style={{fontSize:'11px',fontWeight:'600',color:cfg.text}}>
                  {cfg.label}
                </span>
                <span style={{fontSize:'10px',color:'#9A9A9A'}}>
                  · {order.items.reduce((s,i)=>s+i.quantity,0)} items
                </span>
              </div>
            </div>
          </div>

          {/* Right: timer + chevron */}
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p style={{fontSize:'9px',color:'#9A9A9A',textTransform:'uppercase',
                letterSpacing:'0.1em',marginBottom:'2px'}}>
                {order.status === 'completed' ? 'Completed In' : 'Time Elapsed'}
              </p>
              <p style={{fontSize:'20px',fontWeight:'800',
                color:tColor,fontFamily:'monospace',lineHeight:1}}>
                {formatAge(age)}
              </p>
            </div>
            <span style={{
              color:'#9A9A9A', fontSize:'12px',
              transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
              transition:'transform 0.2s',
            }}>▾</span>
          </div>
        </div>
      </button>

      {/* Expanded body */}
      {open && (
        <div style={{padding:'0 16px 16px'}}>

          {/* Items */}
          <div style={{paddingTop:'14px',marginBottom:'12px',display:'flex',flexDirection:'column',gap:'12px'}}>
            {order.items.map((item,i) => (
              <div key={i} style={{display:'flex',gap:'12px',alignItems:'flex-start'}}>
                {/* Qty badge */}
                <div style={{
                  background:'#E63946',color:'#fff',fontWeight:'700',
                  fontSize:'12px',borderRadius:'6px',padding:'2px 8px',
                  flexShrink:0,marginTop:'2px',
                }}>
                  ×{item.quantity}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontWeight:'700',fontSize:'14px',color:'#F5F5F5',marginBottom:'4px'}}>
                    {item.name}
                  </p>
                  {/* Variant pills */}
                  {item.variant_selection && (
                    <div style={{display:'flex',flexWrap:'wrap',gap:'4px',marginBottom:'6px'}}>
                      {item.variant_selection.portion && (
                        <span style={{fontSize:'10px',background:'#1C1C1C',
                          border:'1px solid #2A2A2A',color:'#9A9A9A',
                          borderRadius:'20px',padding:'2px 8px'}}>
                          {item.variant_selection.portion.name}
                        </span>
                      )}
                      {item.variant_selection.spice && (
                        <span style={{fontSize:'10px',background:'#1C1C1C',
                          border:'1px solid #2A2A2A',color:'#9A9A9A',
                          borderRadius:'20px',padding:'2px 8px'}}>
                          🌶 {item.variant_selection.spice.name}
                        </span>
                      )}
                      {item.variant_selection.addons?.map((a,ai) => (
                        <span key={ai} style={{fontSize:'10px',background:'rgba(212,160,23,0.1)',
                          border:'1px solid rgba(212,160,23,0.25)',color:'#D4A017',
                          borderRadius:'20px',padding:'2px 8px'}}>
                          + {a.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {/* Special instructions — gold box like Stitch */}
                  {item.variant_selection?.special_instructions && (
                    <div style={{
                      background:'rgba(212,160,23,0.06)',
                      border:'1px solid rgba(212,160,23,0.2)',
                      borderRadius:'10px',
                      padding:'8px 12px',
                      marginTop:'4px',
                    }}>
                      <p style={{fontSize:'9px',color:'#D4A017',fontWeight:'700',
                        textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:'4px'}}>
                        ✏ Special Instructions
                      </p>
                      <p style={{fontSize:'12px',color:'#F5F5F5',fontStyle:'italic',lineHeight:'1.4'}}>
                        &ldquo;{item.variant_selection.special_instructions}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Footer: item count + total */}
          <div style={{
            display:'flex',justifyContent:'space-between',alignItems:'center',
            paddingTop:'10px',borderTop:'1px solid #2A2A2A',marginBottom:'12px',
          }}>
            <span style={{color:'#9A9A9A',fontSize:'11px'}}>
              {order.items.reduce((s,i)=>s+i.quantity,0)} items · Table {order.table_number}
            </span>
            <span style={{color:'#D4A017',fontWeight:'700',fontSize:'15px'}}>
              ₹{order.total_amount}
            </span>
          </div>

          {/* Action button */}
          {cfg.nextLabel && (
            <button
              onClick={handleNext}
              disabled={loading}
              style={{
                width:'100%',background:'#E63946',color:'#fff',
                fontWeight:'700',fontSize:'13px',borderRadius:'12px',
                padding:'14px',border:'none',cursor:'pointer',
                display:'flex',alignItems:'center',justifyContent:'center',gap:'8px',
                opacity: loading ? 0.6 : 1,
                transition:'opacity 0.2s, transform 0.1s',
              }}
            >
              {loading
                ? <span style={{
                    width:'16px',height:'16px',border:'2px solid rgba(255,255,255,0.3)',
                    borderTopColor:'#fff',borderRadius:'50%',
                    animation:'spin 0.8s linear infinite',display:'inline-block',
                  }} />
                : cfg.nextLabel
              }
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Kitchen Page ─────────────────────────────────────────────────────────

function KitchenDashboard() {
  const [orders,        setOrders]        = useState<KitchenOrder[]>([]);
  const [menuItems,     setMenuItems]     = useState<MenuItem[]>([]);
  const [activeTab,     setActiveTab]     = useState<'orders'|'availability'|'settings'>('orders');
  const [isConnected,   setIsConnected]   = useState(true);
  const [lastUpdated,   setLastUpdated]   = useState(new Date());
  const [sortMode,      setSortMode]      = useState<SortMode>('priority');
  const [chefPick,      setChefPick]      = useState('');
  const [chefPickSaved, setChefPickSaved] = useState(false);
  const [waitTime,      setWaitTime]      = useState<number|null>(null);
  const [waitEnabled,   setWaitEnabled]   = useState(false);
  const [waitSaved,     setWaitSaved]     = useState(false);
  const [menuSearch,    setMenuSearch]    = useState('');
  const [doneOrders,  setDoneOrders]  = useState<KitchenOrder[]>([]);
  const [doneLoading, setDoneLoading] = useState(false);
  const [orderTab,    setOrderTab]    = useState<'confirm'|'preparing'|'done'>('confirm');
  const pollRef = useRef<ReturnType<typeof setInterval>|null>(null);
  const lastPollRef = useRef<number>(Date.now());

  // ── Load menu items once ──────────────────────────────────
  useEffect(() => {
    // Load restaurant settings (chef pick, wait time)
    fetch('http://localhost:8000/api/menu/spice-garden')
      .then(r => r.json())
      .then((d: { chef_pick?: string | null; wait_time_mins?: number | null }) => {
        if (d.chef_pick) setChefPick(d.chef_pick);
        if (d.wait_time_mins) { setWaitTime(d.wait_time_mins); setWaitEnabled(true); }
      }).catch(() => {});

    // Load menu items from public menu endpoint — no auth needed
    fetch('http://localhost:8000/api/menu/spice-garden')
      .then(r => r.json())
      .then((data: { categories: { name: string; items: { id: number; name: string; price: number; is_available: boolean; image_url: string | null }[] }[] }) => {
        const allItems: MenuItem[] = [];
        data.categories.forEach(cat => {
          cat.items.forEach(i => {
            allItems.push({
              id: i.id, name: i.name, category: cat.name,
              price: i.price, is_available: i.is_available,
              emoji: '🍽️', image_url: resolveImageUrl(i.image_url) ?? '',
            });
          });
        });
        setMenuItems(allItems);
      }).catch(() => {});
  }, []);

  // ── Poll every 3s ─────────────────────────────────────────
  const poll = useCallback(async () => {
    try {
      const data = await getKitchenOrders();
      setOrders(data as unknown as KitchenOrder[]);
      lastPollRef.current = Date.now();
      setLastUpdated(new Date());
      setIsConnected(true);
    } catch {
      if (Date.now() - lastPollRef.current > 10000) setIsConnected(false);
    }
  }, []);

  useEffect(() => {
    poll(); // immediate first load
    pollRef.current = setInterval(() => {
      if (Date.now() - lastPollRef.current > 10000) setIsConnected(false);
      poll();
    }, 3000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [poll]);

  const loadDoneOrders = useCallback(async () => {
    setDoneLoading(true);
    try {
      const token = localStorage.getItem('qr_token');
      const res = await fetch(
        'http://localhost:8000/api/owner/spice-garden/orders?status=completed&date=today',
        { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
      );
      if (!res.ok) return;
      const data = await res.json();
      const mapped: KitchenOrder[] = (data.orders ?? []).map((o: {
        id: number; table_number: string; status: string;
        total_amount: number; source: string; created_at: string;
        completed_at?: string | null;
        items: { name: string; price: number; quantity: number; variant_selection?: unknown }[];
      }) => ({
        id:           o.id,
        table_number: o.table_number,
        status:       o.status as OrderStatus,
        total_amount: o.total_amount,
        source:       o.source,
        age_seconds:  o.completed_at
          ? Math.floor((parseUTC(o.completed_at).getTime() - parseUTC(o.created_at).getTime()) / 1000)
          : Math.floor((Date.now() - parseUTC(o.created_at).getTime()) / 1000),
        items:        o.items,
      }));
      setDoneOrders(mapped);
    } catch { /* ignore */ } finally {
      setDoneLoading(false);
    }
  }, []);

  // Load done orders on mount + whenever Done tab is opened
  useEffect(() => { loadDoneOrders(); }, [loadDoneOrders]);
  useEffect(() => { if (orderTab === 'done') loadDoneOrders(); }, [orderTab, loadDoneOrders]);

  const handleStatusChange = (id: number, status: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
    updateOrderStatus(id, status)
      .then(() => { if (status === 'completed') loadDoneOrders(); })
      .catch(() => {
        getKitchenOrders().then(d => setOrders(d as unknown as KitchenOrder[])).catch(() => {});
      });
  };

  const handleAvailabilityToggle = (id: number, available: boolean) => {
    setMenuItems(prev => prev.map(i => i.id === id ? { ...i, is_available: available } : i));
    toggleItemAvailability(id, available).catch(() => {
      // revert on failure
      setMenuItems(prev => prev.map(i => i.id === id ? { ...i, is_available: !available } : i));
    });
  };

  const handleSaveChefPick = async () => {
    try {
      await fetch('http://localhost:8000/api/kitchen/spice-garden/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('qr_token')}` },
        body: JSON.stringify({ chef_pick: chefPick.trim() || null }),
      });
      setChefPickSaved(true);
      setTimeout(() => setChefPickSaved(false), 2500);
    } catch { /* ignore */ }
  };

  const handleWaitToggle = () => {
    const next = !waitEnabled;
    setWaitEnabled(next);
    const mins = next ? 15 : null;
    setWaitTime(mins);
    fetch('http://localhost:8000/api/kitchen/spice-garden/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('qr_token')}` },
      body: JSON.stringify({ wait_time_mins: mins }),
    }).catch(() => {});
  };

  const handleWaitSelect = (mins: number) => {
    setWaitTime(mins);
    fetch('http://localhost:8000/api/kitchen/spice-garden/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('qr_token')}` },
      body: JSON.stringify({ wait_time_mins: mins }),
    }).catch(() => {});
    setWaitSaved(true);
    setTimeout(() => setWaitSaved(false), 2000);
  };

  // Derived
  const toConfirm      = orders.filter(o => o.status === 'pending');
  const inProgress     = orders.filter(o => ['confirmed','preparing','ready'].includes(o.status));
  const activeOrders   = orders.filter(o => o.status !== 'completed');
  const pendingCount   = toConfirm.length;
  const unavailableCount = menuItems.filter(i => !i.is_available).length;
  const sortedActive   = sortOrders(
    orderTab === 'confirm' ? toConfirm : orderTab === 'preparing' ? inProgress : doneOrders,
    sortMode
  );
  const categories      = [...new Set(menuItems.map(i => i.category))];
  const filteredMenu    = menuItems.filter(i =>
    i.name.toLowerCase().includes(menuSearch.toLowerCase())
  );

  const SORT_OPTIONS: { value: SortMode; label: string }[] = [
    { value:'priority',  label:'Priority (default)' },
    { value:'pending',   label:'Pending first'       },
    { value:'confirmed', label:'Confirmed first'     },
    { value:'preparing', label:'Preparing first'     },
    { value:'ready',     label:'Ready first'         },
    { value:'oldest',    label:'Oldest first'        },
    { value:'newest',    label:'Newest first'        },
  ];

  return (
    <>
      {/* Injected styles from Stitch (pulse + spin animations) */}
      <style>{`
        @keyframes statusPulse {
          0%   { box-shadow: 0 0 0 0 rgba(230,57,70,0.7); transform: scale(0.95); }
          70%  { box-shadow: 0 0 0 6px rgba(230,57,70,0); transform: scale(1); }
          100% { box-shadow: 0 0 0 0 rgba(230,57,70,0); transform: scale(0.95); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:translateY(0); } }
        .kitchen-card-in { animation: fadeIn 0.25s ease-out forwards; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0A0A0A; }
        ::-webkit-scrollbar-thumb { background: #2A2A2A; border-radius: 10px; }
        .ios-toggle:checked + .ios-toggle-label { background-color: #22C55E !important; }
        .ios-toggle:checked + .ios-toggle-label::after { transform: translateX(20px); }
        .ios-toggle-label {
          width:44px; height:24px; background:#2A2A2A; border-radius:999px;
          position:relative; cursor:pointer; display:inline-block;
          transition: background 0.2s;
        }
        .ios-toggle-label::after {
          content:''; position:absolute; top:3px; left:3px;
          width:18px; height:18px; background:#fff; border-radius:50%;
          transition: transform 0.2s;
        }
        .ios-toggle { display:none; }
      `}</style>

      <div style={{minHeight:'100vh',background:'#0A0A0A',fontFamily:'Inter,sans-serif'}}>

        {/* ── Header — Stitch glass style ──────────────────── */}
        <header style={{
          position:'sticky',top:0,zIndex:40,width:'100%',
          background:'rgba(17,17,17,0.85)',
          backdropFilter:'blur(12px)',
          borderBottom:'1px solid #2A2A2A',
          WebkitBackdropFilter:'blur(12px)',
        }}>
          {/* Top row */}
          <div style={{
            display:'flex',alignItems:'center',
            justifyContent:'space-between',
            padding:'12px 16px',
          }}>
            {/* Logo + name */}
            <div style={{display:'flex',alignItems:'center',gap:'12px'}}>
              <div style={{
                width:'40px',height:'40px',borderRadius:'10px',
                background:'linear-gradient(135deg,#E63946,#D4A017)',
                display:'flex',alignItems:'center',justifyContent:'center',
                fontWeight:'800',color:'#fff',fontSize:'14px',flexShrink:0,
              }}>SG</div>
              <div>
                <h1 style={{fontWeight:'700',fontSize:'15px',color:'#F5F5F5',lineHeight:1.2}}>
                  Kitchen Screen
                </h1>
                <p style={{fontSize:'10px',color:'#9A9A9A'}}>
                  Spice Garden · Indore
                </p>
              </div>
            </div>

            {/* Status badges */}
            <div style={{display:'flex',alignItems:'center',gap:'8px',flexWrap:'wrap'}}>
              {waitTime && waitEnabled && (
                <div style={{
                  display:'flex',alignItems:'center',gap:'5px',
                  background:'rgba(212,160,23,0.1)',
                  border:'1px solid rgba(212,160,23,0.3)',
                  borderRadius:'999px',padding:'4px 10px',
                }}>
                  <span style={{width:'6px',height:'6px',borderRadius:'50%',
                    background:'#D4A017',animation:'statusPulse 2s infinite',
                    display:'inline-block'}} />
                  <span style={{fontSize:'10px',color:'#D4A017',fontWeight:'600'}}>
                    {waitTime}m wait
                  </span>
                </div>
              )}
              {pendingCount > 0 && (
                <div style={{
                  display:'flex',alignItems:'center',gap:'5px',
                  background:'rgba(230,57,70,0.1)',
                  border:'1px solid rgba(230,57,70,0.3)',
                  borderRadius:'999px',padding:'4px 10px',
                }}>
                  <span style={{width:'6px',height:'6px',borderRadius:'50%',
                    background:'#E63946',animation:'statusPulse 2s infinite',
                    display:'inline-block'}} />
                  <span style={{fontSize:'10px',fontWeight:'700',
                    color:'#E63946',textTransform:'uppercase',letterSpacing:'0.05em'}}>
                    {pendingCount} New
                  </span>
                </div>
              )}
              <div style={{
                display:'flex',alignItems:'center',gap:'5px',
                background:'#1C1C1C',border:'1px solid #2A2A2A',
                borderRadius:'999px',padding:'4px 10px',
              }}>
                <span style={{
                  width:'8px',height:'8px',borderRadius:'50%',
                  background: isConnected ? '#22C55E' : '#EF4444',
                  display:'inline-block',
                  animation: isConnected ? 'statusPulse 2s infinite' : 'none',
                  boxShadow: isConnected ? '0 0 0 0 rgba(34,197,94,0.7)' : 'none',
                }} />
                <span style={{fontSize:'10px',fontWeight:'700',
                  color: isConnected ? '#22C55E' : '#EF4444',
                  textTransform:'uppercase',letterSpacing:'0.05em'}}>
                  {isConnected ? 'Live' : 'Offline'}
                </span>
              </div>
            </div>
          </div>

          {/* Stats row — Stitch design with icons */}
          <div style={{
            display:'grid',gridTemplateColumns:'repeat(4,1fr)',
            gap:'8px',padding:'0 16px 12px',
          }}>
            {[
              { label:'Active',    value:activeOrders.length,    color:'#E63946', icon:'📋' },
              { label:'Pending',   value:pendingCount,           color:'#F59E0B', icon:'⏳' },
              { label:'Done Today',value:doneOrders.length,      color:'#22C55E', icon:'✅' },
              { label:'Sold Out',  value:unavailableCount,       color:'#9A9A9A', icon:'🚫' },
            ].map(s => (
              <div key={s.label} style={{
                background:'#141414',border:'1px solid #2A2A2A',
                borderRadius:'12px',padding:'10px 12px',
                display:'flex',alignItems:'center',justifyContent:'space-between',
                transition:'border-color 0.2s',cursor:'default',
              }}>
                <div>
                  <p style={{fontSize:'9px',color:'#9A9A9A',
                    textTransform:'uppercase',letterSpacing:'0.1em',
                    fontWeight:'600',marginBottom:'2px'}}>
                    {s.label}
                  </p>
                  <p style={{fontSize:'26px',fontWeight:'800',
                    color:s.color,lineHeight:1}}>
                    {String(s.value).padStart(2,'0')}
                  </p>
                </div>
                <span style={{fontSize:'20px',opacity:0.4}}>{s.icon}</span>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div style={{display:'flex',borderTop:'1px solid #2A2A2A'}}>
            {([
              { key:'orders'       as const, label:'📋 Orders',  badge:activeOrders.length  },
              { key:'availability' as const, label:'🍽️ Menu',    badge:unavailableCount     },
              { key:'settings'     as const, label:'⚙️ Settings', badge:0                   },
            ]).map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                style={{
                  flex:1,padding:'12px 8px',fontSize:'12px',fontWeight:'600',
                  background:'transparent',border:'none',cursor:'pointer',
                  color: activeTab===tab.key ? '#E63946' : '#9A9A9A',
                  borderBottom: activeTab===tab.key ? '2px solid #E63946' : '2px solid transparent',
                  transition:'color 0.2s, border-color 0.2s',
                  display:'flex',alignItems:'center',justifyContent:'center',gap:'4px',
                }}
              >
                {tab.label}
                {tab.badge > 0 && (
                  <span style={{
                    background:'#E63946',color:'#fff',fontSize:'9px',
                    fontWeight:'700',borderRadius:'999px',padding:'1px 5px',
                  }}>{tab.badge}</span>
                )}
              </button>
            ))}
          </div>
        </header>

        {/* ── Content ────────────────────────────────────── */}
        <div style={{padding:'16px',paddingBottom:'40px'}}>

          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <div>
              {/* ── 3 sub-tabs ─────────────────────────────── */}
              <div style={{ display:'flex', gap:'6px', marginBottom:'14px' }}>
                {([
                  { key:'confirm'   as const, label:'To Confirm', count: toConfirm.length,   color:'#E63946' },
                  { key:'preparing' as const, label:'In Progress',count: inProgress.length,  color:'#D4A017' },
                  { key:'done'      as const, label:'Done',        count: doneOrders.length,      color:'#22C55E' },
                ]).map(t => (
                  <button key={t.key} onClick={() => setOrderTab(t.key)} style={{
                    flex:1, padding:'10px 4px', borderRadius:'10px', border:'none', cursor:'pointer',
                    background: orderTab === t.key ? t.color : '#1C1C1C',
                    color: orderTab === t.key ? '#0A0A0A' : '#9A9A9A',
                    fontWeight:'700', fontSize:'11px', display:'flex',
                    flexDirection:'column', alignItems:'center', gap:'2px',
                    transition:'all 0.15s',
                  }}>
                    <span style={{ fontSize:'18px', lineHeight:1 }}>
                      {t.key==='confirm' ? '⏳' : t.key==='preparing' ? '🔥' : '✅'}
                    </span>
                    <span>{t.label}</span>
                    {t.count > 0 && (
                      <span style={{
                        background: orderTab===t.key ? 'rgba(0,0,0,0.3)' : t.color,
                        color: orderTab===t.key ? '#0A0A0A' : '#0A0A0A',
                        borderRadius:'99px', padding:'1px 7px', fontSize:'10px', fontWeight:'800',
                      }}>{t.count}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Sort + last updated row */}
              <div style={{
                display:'flex',alignItems:'center',justifyContent:'space-between',
                marginBottom:'14px',flexWrap:'wrap',gap:'8px',
              }}>
                {/* Sort dropdown */}
                <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
                  <label style={{fontSize:'11px',color:'#9A9A9A',whiteSpace:'nowrap'}}>
                    Sort by:
                  </label>
                  <select
                    value={sortMode}
                    onChange={e => setSortMode(e.target.value as SortMode)}
                    style={{
                      background:'#1C1C1C',border:'1px solid #2A2A2A',
                      borderRadius:'8px',padding:'6px 10px',
                      color:'#F5F5F5',fontSize:'12px',fontWeight:'600',
                      cursor:'pointer',outline:'none',
                    }}
                  >
                    {SORT_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <p style={{fontSize:'10px',color:'#9A9A9A'}}>
                  Refreshes every 3s · {lastUpdated.toLocaleTimeString('en-IN',{
                    hour:'2-digit',minute:'2-digit',second:'2-digit'
                  })}
                </p>
              </div>

              {/* Orders list */}
              {doneLoading && orderTab === 'done' ? (
                <div style={{background:'#141414',border:'1px solid #2A2A2A',
                  borderRadius:'16px',padding:'64px 16px',textAlign:'center'}}>
                  <p style={{color:'#9A9A9A',fontSize:'13px'}}>Loading completed orders...</p>
                </div>
              ) : sortedActive.length === 0 ? (
                <div style={{
                  background:'#141414',border:'1px solid #2A2A2A',
                  borderRadius:'16px',padding:'64px 16px',textAlign:'center',
                }}>
                  <p style={{fontSize:'48px',marginBottom:'12px'}}>
                    {orderTab==='confirm' ? '✅' : orderTab==='preparing' ? '😴' : '📭'}
                  </p>
                  <p style={{color:'#F5F5F5',fontWeight:'600',fontSize:'16px'}}>
                    {orderTab==='confirm' ? 'No orders to confirm' : orderTab==='preparing' ? 'Nothing in progress' : 'No completed orders today'}
                  </p>
                  <p style={{color:'#9A9A9A',fontSize:'13px',marginTop:'4px'}}>
                    No active orders right now
                  </p>
                </div>
              ) : (
                <div style={{display:'flex',flexDirection:'column',gap:'10px'}}>
                  {sortedActive.map(order => (
                    <div key={order.id} className="kitchen-card-in">
                      <OrderCard order={order} onStatusChange={handleStatusChange} />
                    </div>
                  ))}
                </div>
              )}

            </div>
          )}

          {/* AVAILABILITY TAB */}
          {activeTab === 'availability' && (
            <div>
              {/* Search — from Stitch */}
              <div style={{
                display:'flex',alignItems:'center',justifyContent:'space-between',
                marginBottom:'16px',flexWrap:'wrap',gap:'10px',
              }}>
                <h2 style={{fontWeight:'700',fontSize:'16px',color:'#F5F5F5'}}>
                  Menu Availability
                </h2>
                <div style={{position:'relative'}}>
                  <span style={{
                    position:'absolute',left:'10px',top:'50%',
                    transform:'translateY(-50%)',fontSize:'14px',color:'#9A9A9A',
                  }}>🔍</span>
                  <input
                    type="text"
                    placeholder="Search items..."
                    value={menuSearch}
                    onChange={e => setMenuSearch(e.target.value)}
                    style={{
                      background:'#1C1C1C',border:'1px solid #2A2A2A',
                      borderRadius:'999px',padding:'8px 14px 8px 32px',
                      color:'#F5F5F5',fontSize:'12px',outline:'none',
                      width:'200px',
                    }}
                  />
                </div>
              </div>

              {/* Table layout from Stitch — but with our actual menu items */}
              {categories.map(cat => {
                const catItems = filteredMenu.filter(i => i.category === cat);
                if (catItems.length === 0) return null;
                return (
                  <div key={cat} style={{marginBottom:'16px'}}>
                    {/* Category heading */}
                    <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'10px'}}>
                      <div style={{width:'3px',height:'16px',
                        background:'#D4A017',borderRadius:'2px'}} />
                      <p style={{fontSize:'10px',color:'#9A9A9A',
                        textTransform:'uppercase',letterSpacing:'0.1em',fontWeight:'600'}}>
                        {cat}
                      </p>
                    </div>

                    {/* Table */}
                    <div style={{
                      background:'#141414',border:'1px solid #2A2A2A',
                      borderRadius:'16px',overflow:'hidden',
                    }}>
                      {/* Table header */}
                      <div style={{
                        display:'grid',
                        gridTemplateColumns:'1fr 80px 100px',
                        background:'#1C1C1C',borderBottom:'1px solid #2A2A2A',
                        padding:'8px 16px',
                      }}>
                        {['Dish','Price','Status'].map(h => (
                          <p key={h} style={{fontSize:'9px',color:'#9A9A9A',
                            textTransform:'uppercase',letterSpacing:'0.1em',fontWeight:'700',
                            textAlign: h==='Status' ? 'right' : 'left'}}>
                            {h}
                          </p>
                        ))}
                      </div>

                      {/* Rows */}
                      {catItems.map((item, idx) => (
                        <div key={item.id} style={{
                          display:'grid',
                          gridTemplateColumns:'1fr 80px 100px',
                          alignItems:'center',
                          padding:'12px 16px',
                          borderBottom: idx < catItems.length-1 ? '1px solid #2A2A2A' : 'none',
                          background: !item.is_available ? 'rgba(239,68,68,0.04)' : 'transparent',
                          transition:'background 0.2s',
                        }}>
                          {/* Dish */}
                          <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                            <div style={{
                              width:'44px',height:'44px',borderRadius:'8px',
                              background:'#1C1C1C',border:'1px solid #2A2A2A',
                              overflow:'hidden',flexShrink:0,position:'relative',
                              filter: !item.is_available ? 'grayscale(100%) brightness(0.5)' : 'none',
                              transition:'filter 0.3s',
                            }}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.image_url}
                                alt={item.name}
                                style={{
                                  width:'100%',height:'100%',
                                  objectFit:'cover',display:'block',
                                }}
                                onError={(e) => {
                                  const t = e.target as HTMLImageElement;
                                  t.style.display = 'none';
                                  if (t.parentElement) {
                                    t.parentElement.innerHTML = `<span style="font-size:20px;display:flex;align-items:center;justify-content:center;height:100%">${item.emoji}</span>`;
                                  }
                                }}
                              />
                            </div>
                            <div>
                              <p style={{
                                fontWeight:'600',fontSize:'13px',
                                color: item.is_available ? '#F5F5F5' : '#9A9A9A',
                                textDecoration: item.is_available ? 'none' : 'line-through',
                              }}>
                                {item.name}
                              </p>
                              {!item.is_available && (
                                <span style={{
                                  fontSize:'9px',background:'rgba(239,68,68,0.15)',
                                  color:'#EF4444',borderRadius:'4px',
                                  padding:'1px 5px',fontWeight:'700',
                                }}>
                                  Sold Out
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Price */}
                          <p style={{fontSize:'13px',color:'#9A9A9A'}}>
                            ₹{item.price}
                          </p>

                          {/* Toggle */}
                          <div style={{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:'8px'}}>
                            <span style={{fontSize:'10px',
                              color: item.is_available ? '#22C55E' : '#9A9A9A'}}>
                              {item.is_available ? '● Available' : '● Off'}
                            </span>
                            <div style={{position:'relative',cursor:'pointer'}}
                              onClick={() => handleAvailabilityToggle(item.id, !item.is_available)}>
                              <div style={{
                                width:'44px',height:'24px',borderRadius:'999px',
                                background: item.is_available ? '#22C55E' : '#2A2A2A',
                                transition:'background 0.2s',position:'relative',
                              }}>
                                <div style={{
                                  position:'absolute',
                                  top:'3px',
                                  left: item.is_available ? '23px' : '3px',
                                  width:'18px',height:'18px',borderRadius:'50%',
                                  background:'#fff',
                                  transition:'left 0.2s',
                                  boxShadow:'0 1px 3px rgba(0,0,0,0.3)',
                                }} />
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div style={{display:'flex',flexDirection:'column',gap:'14px'}}>

              {/* Chef's pick */}
              <div style={{
                background:'#141414',border:'1px solid #2A2A2A',
                borderRadius:'16px',padding:'16px',
              }}>
                <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'12px'}}>
                  <div style={{width:'3px',height:'16px',background:'#D4A017',borderRadius:'2px'}} />
                  <p style={{fontSize:'11px',color:'#9A9A9A',
                    textTransform:'uppercase',letterSpacing:'0.1em',fontWeight:'600'}}>
                    Chef&apos;s Pick Today
                  </p>
                </div>
                <p style={{fontSize:'11px',color:'#9A9A9A',marginBottom:'10px',lineHeight:'1.5'}}>
                  Shown as a featured banner on the customer menu instantly.
                </p>
                <div style={{
                  background:'#1C1C1C',border:'1px solid #2A2A2A',
                  borderRadius:'12px',padding:'12px',marginBottom:'8px',
                }}>
                  <label style={{
                    fontSize:'9px',color:'#9A9A9A',
                    textTransform:'uppercase',letterSpacing:'0.1em',
                    fontWeight:'700',display:'block',marginBottom:'6px',
                  }}>
                    Announcement text
                  </label>
                  <textarea
                    value={chefPick}
                    onChange={e => setChefPick(e.target.value)}
                    placeholder="e.g. Fresh Mutton Biryani — limited 20 portions only!"
                    rows={3}
                    maxLength={120}
                    style={{
                      width:'100%',background:'transparent',border:'none',
                      color:'#F5F5F5',fontSize:'13px',resize:'none',outline:'none',
                      fontFamily:'Inter,sans-serif',lineHeight:'1.5',
                    }}
                  />
                </div>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                  <p style={{fontSize:'10px',color:'#9A9A9A'}}>{chefPick.length}/120</p>
                  <button
                    onClick={handleSaveChefPick}
                    disabled={!chefPick.trim()}
                    style={{
                      background: chefPickSaved ? '#22C55E' : '#D4A017',
                      color: chefPickSaved ? '#fff' : '#0A0A0A',
                      border:'none',borderRadius:'8px',
                      padding:'8px 16px',fontSize:'12px',fontWeight:'700',
                      cursor:'pointer',opacity: !chefPick.trim() ? 0.4 : 1,
                      transition:'background 0.2s',
                    }}
                  >
                    {chefPickSaved ? '✓ Saved!' : 'Update Special'}
                  </button>
                </div>
              </div>

              {/* Wait time */}
              <div style={{
                background:'#141414',border:'1px solid #2A2A2A',
                borderRadius:'16px',padding:'16px',
              }}>
                <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'12px'}}>
                  <div style={{width:'3px',height:'16px',background:'#D4A017',borderRadius:'2px'}} />
                  <p style={{fontSize:'11px',color:'#9A9A9A',
                    textTransform:'uppercase',letterSpacing:'0.1em',fontWeight:'600'}}>
                    Kitchen Wait Time
                  </p>
                </div>
                <p style={{fontSize:'11px',color:'#9A9A9A',marginBottom:'14px',lineHeight:'1.5'}}>
                  Shows an estimated wait banner on the customer menu when enabled.
                </p>

                {/* ON/OFF toggle row */}
                <div style={{
                  display:'flex',alignItems:'center',justifyContent:'space-between',
                  marginBottom: waitEnabled ? '14px' : '0',
                }}>
                  <span style={{fontSize:'13px',color:'#F5F5F5',fontWeight:'500'}}>
                    {waitEnabled
                      ? `Kitchen busy — ${waitTime}m wait showing`
                      : 'Kitchen is not busy'}
                  </span>
                  {/* Proper toggle */}
                  <div
                    onClick={handleWaitToggle}
                    style={{
                      width:'44px',height:'24px',borderRadius:'999px',
                      background: waitEnabled ? '#D4A017' : '#2A2A2A',
                      position:'relative',cursor:'pointer',
                      transition:'background 0.2s',flexShrink:0,
                    }}
                  >
                    <div style={{
                      position:'absolute',top:'3px',
                      left: waitEnabled ? '23px' : '3px',
                      width:'18px',height:'18px',borderRadius:'50%',
                      background:'#fff',transition:'left 0.2s',
                      boxShadow:'0 1px 3px rgba(0,0,0,0.3)',
                    }} />
                  </div>
                </div>

                {/* Time selector */}
                {waitEnabled && (
                  <div>
                    <p style={{fontSize:'10px',color:'#9A9A9A',marginBottom:'8px'}}>
                      Estimated wait time
                    </p>
                    <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
                      {[10,15,20,25,30,45].map(mins => (
                        <button
                          key={mins}
                          onClick={() => handleWaitSelect(mins)}
                          style={{
                            padding:'8px 16px',borderRadius:'12px',
                            fontSize:'13px',fontWeight:'600',cursor:'pointer',
                            border: waitTime===mins
                              ? 'none'
                              : '1px solid #2A2A2A',
                            background: waitTime===mins ? '#E63946' : '#1C1C1C',
                            color: waitTime===mins ? '#fff' : '#9A9A9A',
                            transition:'all 0.2s',
                          }}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                    {waitSaved && (
                      <p style={{
                        color:'#22C55E',fontSize:'11px',marginTop:'8px',
                        animation:'fadeIn 0.3s ease-out',
                      }}>
                        ✓ Customer menu updated
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Quick links */}
              <div style={{
                background:'#141414',border:'1px solid #2A2A2A',
                borderRadius:'16px',overflow:'hidden',
              }}>
                <div style={{
                  display:'flex',alignItems:'center',gap:'8px',
                  padding:'14px 16px',borderBottom:'1px solid #2A2A2A',
                }}>
                  <div style={{width:'3px',height:'16px',background:'#D4A017',borderRadius:'2px'}} />
                  <p style={{fontSize:'11px',color:'#9A9A9A',
                    textTransform:'uppercase',letterSpacing:'0.1em',fontWeight:'600'}}>
                    Quick Links
                  </p>
                </div>
                {[
                  { icon:'🍽️', label:'Customer Menu',  url:'/menu/spice-garden'  },
                  { icon:'📊', label:'Owner Dashboard', url:'/owner/spice-garden' },
                  { icon:'🔄', label:'Refresh System',  url:null                  },
                ].map((row,i,arr) => (
                  <div
                    key={row.label}
                    style={{
                      display:'flex',alignItems:'center',justifyContent:'space-between',
                      padding:'14px 16px',
                      borderBottom: i<arr.length-1 ? '1px solid #2A2A2A' : 'none',
                      cursor: row.url ? 'pointer' : 'pointer',
                    }}
                  >
                    <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                      <span style={{fontSize:'16px'}}>{row.icon}</span>
                      <span style={{fontSize:'13px',color:'#F5F5F5',fontWeight:'500'}}>
                        {row.label}
                      </span>
                    </div>
                    <span style={{fontSize:'11px',color:'#9A9A9A',fontFamily:'monospace'}}>
                      {row.url || '→'}
                    </span>
                  </div>
                ))}
              </div>

            </div>
          )}
        </div>

        {/* ── Footer — from Stitch ──────────────────────── */}
        <footer style={{
          background:'#1C1C1C',borderTop:'1px solid #2A2A2A',
          padding:'10px 16px',
          display:'flex',alignItems:'center',justifyContent:'space-between',
          fontSize:'9px',color:'#9A9A9A',
          textTransform:'uppercase',letterSpacing:'0.15em',fontWeight:'700',
          position:'sticky',bottom:0,
        }}>
          <div style={{display:'flex',alignItems:'center',gap:'12px'}}>
            <span>Terminal: SG-KITCH-01</span>
            <span style={{
              color: isConnected ? '#22C55E' : '#EF4444',
              display:'flex',alignItems:'center',gap:'4px',
            }}>
              <span style={{
                width:'6px',height:'6px',borderRadius:'50%',
                background: isConnected ? '#22C55E' : '#EF4444',
                display:'inline-block',
              }} />
              {isConnected ? 'Sync OK' : 'Sync LOST'}
            </span>
          </div>
          <span>
            Last sync:{' '}
            <span style={{color:'#F5F5F5'}}>
              {lastUpdated.toLocaleTimeString('en-IN',{
                hour:'2-digit',minute:'2-digit',second:'2-digit',
              })}
            </span>
          </span>
        </footer>

      </div>
    </>
  );
}

export default function KitchenPage() {
  return (
    <LoginGate requiredRole="chef">
      <KitchenDashboard />
    </LoginGate>
  );
}
