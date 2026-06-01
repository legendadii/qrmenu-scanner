'use client';

import { useState, useEffect } from 'react';
import { LoginGate } from '@/components/menu/login-gate';
import { parseUTC } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

type OwnerTab = 'overview' | 'orders' | 'online' | 'customers' | 'reviews' | 'menu' | 'offers' | 'settings';
type DateFilter = 'today' | 'week' | 'month';
type OrderFilter = 'all' | 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed';
type CustomerFilter = 'all' | 'vip' | 'new' | 'inactive';
type ReviewFilter = 'all' | 'google' | 'private' | 'critical';

// ── Auth helper ───────────────────────────────────────────────────────────────

function authHeaders() {
  const token = localStorage.getItem('qr_token');
  return { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
}

// ── WhatsApp masking — privacy rule ──────────────────────────────────────────

function maskWA(num: string) {
  if (!num) return '—';
  const digits = num.replace(/\D/g, '');
  if (digits.length < 7) return '—';
  return '+91 ' + digits.slice(0, 5) + '•••' + digits.slice(-2);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const STATUS_CFG: Record<string, { color: string; bg: string; border: string }> = {
  pending:   { color: '#F59E0B', bg: 'rgba(245,158,11,0.12)',  border: 'rgba(245,158,11,0.3)'  },
  confirmed: { color: '#3B82F6', bg: 'rgba(59,130,246,0.12)',  border: 'rgba(59,130,246,0.3)'  },
  preparing: { color: '#F97316', bg: 'rgba(249,115,22,0.12)',  border: 'rgba(249,115,22,0.3)'  },
  ready:     { color: '#22C55E', bg: 'rgba(34,197,94,0.12)',   border: 'rgba(34,197,94,0.3)'   },
  completed: { color: '#9A9A9A', bg: 'rgba(154,154,154,0.08)', border: 'rgba(154,154,154,0.2)' },
};

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div style={{ display: 'flex', gap: '2px' }}>
      {[1,2,3,4,5].map(s => (
        <span key={s} style={{
          fontSize: `${size}px`,
          color: s <= rating ? '#D4A017' : '#2A2A2A',
        }}>★</span>
      ))}
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
      <div style={{ width: '3px', height: '16px', background: '#D4A017', borderRadius: '2px', flexShrink: 0 }} />
      <p style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: '700' }}>
        {children}
      </p>
    </div>
  );
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: '#141414', border: '1px solid #2A2A2A',
      borderRadius: '16px', padding: '16px',
      ...style,
    }}>
      {children}
    </div>
  );
}

function Pill({
  children, active, onClick,
}: { children: React.ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '6px 14px', borderRadius: '999px', fontSize: '11px',
        fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap',
        background: active ? '#E63946' : '#1C1C1C',
        color: active ? '#fff' : '#9A9A9A',
        border: active ? 'none' : '1px solid #2A2A2A',
        transition: 'all 0.15s',
      }}
    >
      {children}
    </button>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div onClick={() => onChange(!on)} style={{
      width: '44px', height: '24px', borderRadius: '999px', cursor: 'pointer',
      background: on ? '#22C55E' : '#2A2A2A', position: 'relative', transition: 'background 0.2s',
      flexShrink: 0,
    }}>
      <div style={{
        position: 'absolute', top: '3px',
        left: on ? '23px' : '3px',
        width: '18px', height: '18px', borderRadius: '50%',
        background: '#fff', transition: 'left 0.2s',
        boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
      }} />
    </div>
  );
}

function InputField({
  label, value, onChange, placeholder, type = 'text',
}: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; type?: string;
}) {
  return (
    <div>
      <label style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase',
        letterSpacing: '0.08em', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
        {label}
      </label>
      <input
        type={type} value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: '100%', background: '#1C1C1C', border: '1px solid #2A2A2A',
          borderRadius: '10px', padding: '10px 12px', color: '#F5F5F5',
          fontSize: '13px', outline: 'none', boxSizing: 'border-box',
        }}
      />
    </div>
  );
}

// ── SVG Revenue Chart ─────────────────────────────────────────────────────────

function RevenueChart({ data, labels }: { data: number[]; labels: string[] }) {
  const max = Math.max(...data, 1);
  const W = 560, H = 160, PAD = 20, BAR_W = 52;
  const GAP = data.length > 1 ? (W - PAD * 2 - BAR_W * data.length) / (data.length - 1) : 0;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H + 30}`} style={{ width: '100%', minWidth: '320px' }}>
        {data.map((val, i) => {
          const barH = (val / max) * H;
          const x    = PAD + i * (BAR_W + GAP);
          const y    = H - barH;
          const isLast = i === data.length - 1;
          return (
            <g key={i}>
              <rect x={x} y={0} width={BAR_W} height={H}
                fill={isLast ? 'rgba(212,160,23,0.08)' : 'rgba(230,57,70,0.06)'}
                rx={6} />
              <rect x={x} y={y} width={BAR_W} height={barH}
                fill={isLast ? '#D4A017' : '#E63946'}
                rx={6} opacity={isLast ? 1 : 0.85} />
              <text x={x + BAR_W / 2} y={y - 5}
                textAnchor="middle" fontSize="9" fill={isLast ? '#D4A017' : '#9A9A9A'} fontWeight="600">
                ₹{val >= 1000 ? (val/1000).toFixed(1)+'k' : val}
              </text>
              <text x={x + BAR_W / 2} y={H + 20}
                textAnchor="middle" fontSize="10" fill={isLast ? '#D4A017' : '#9A9A9A'} fontWeight={isLast ? '700' : '400'}>
                {labels[i]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── Peak Hours Heatmap ────────────────────────────────────────────────────────

function PeakHeatmap({ data, labels }: { data: number[]; labels: string[] }) {
  const max = Math.max(...data, 1);
  const peakIdx = data.indexOf(Math.max(...data));
  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{
        display: 'grid', gridTemplateColumns: `repeat(${data.length}, 1fr)`,
        gap: '6px', minWidth: '320px',
      }}>
        {data.map((val, i) => {
          const intensity = val / max;
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '9px', color: '#9A9A9A' }}>{val}</span>
              <div style={{
                width: '100%', height: '32px', borderRadius: '6px',
                background: intensity > 0.7
                  ? '#E63946'
                  : intensity > 0.4
                  ? `rgba(230,57,70,${0.3 + intensity * 0.5})`
                  : '#1C1C1C',
                transition: 'background 0.3s',
              }} />
              <span style={{ fontSize: '9px', color: '#9A9A9A', whiteSpace: 'nowrap' }}>
                {labels[i]}
              </span>
            </div>
          );
        })}
      </div>
      {peakIdx >= 0 && (
        <p style={{ fontSize: '11px', color: '#D4A017', marginTop: '10px', textAlign: 'center' }}>
          Peak: {labels[peakIdx]} · {data[peakIdx]} orders
        </p>
      )}
    </div>
  );
}

// ── TAB: OVERVIEW ─────────────────────────────────────────────────────────────

function OverviewTab() {
  const [raw,        setRaw]        = useState<Record<string, unknown> | null>(null);
  const [revSources, setRevSources] = useState<Record<string, SourceData>>({});
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [aRes, rRes] = await Promise.all([
          fetch('http://localhost:8000/api/owner/spice-garden/analytics?period=today', { headers: authHeaders() }),
          fetch('http://localhost:8000/api/owner/spice-garden/revenue-sources',        { headers: authHeaders() }),
        ]);
        const [aData, rData] = await Promise.all([aRes.json(), rRes.json()]);
        setRaw(aData);
        setRevSources(rData);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load');
      } finally { setLoading(false); }
    };
    load();
  }, []);

  if (loading) return <div style={{ color: '#9A9A9A', textAlign: 'center', padding: '48px' }}>Loading...</div>;
  if (error)   return <div style={{ color: '#EF4444', textAlign: 'center', padding: '48px' }}>{error}</div>;
  if (!raw)    return null;

  // Normalise the nested API response shape
  const today   = (raw.today   as { revenue: number; orders: number; avg_order_value: number; new_customers: number }) ?? {};
  const chart   = (raw.chart   as { labels: string[]; values: number[] }) ?? { labels: [], values: [] };
  const topItems: { name: string; orders: number; revenue: number }[] = (raw.top_items as { name: string; orders: number; revenue: number }[]) ?? [];
  const peakH:   { hour: number; orders: number }[]                   = (raw.peak_hours as { hour: number; orders: number }[]) ?? [];

  const analytics = {
    revenue:         today.revenue         ?? 0,
    orders:          today.orders          ?? 0,
    avg_order_value: today.avg_order_value ?? 0,
    new_customers:   today.new_customers   ?? 0,
  };
  const maxOrders    = Math.max(...topItems.map(i => i.orders), 1);
  const chartData    = chart.values;
  const chartLabels  = chart.labels;
  const peakData     = peakH.map(h => h.orders);
  const peakLabels   = peakH.map(h => { const hr = h.hour; return hr < 12 ? `${hr}am` : hr === 12 ? '12pm' : `${hr-12}pm`; });
  const revArr       = Object.values(revSources);
  const totalRevSources = revArr.reduce((s, r) => s + r.gross, 0);
  const totalCommission = revArr.reduce((s, r) => s + r.commission, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

      {/* Stat cards — 2×2 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        {[
          { label: "Today's Revenue",  value: `₹${analytics.revenue.toLocaleString('en-IN')}`, icon: '💰', color: '#E63946' },
          { label: 'Orders Today',     value: analytics.orders,                                  icon: '📋', color: '#E63946' },
          { label: 'Avg Order Value',  value: `₹${analytics.avg_order_value}`,                  icon: '📈', color: '#D4A017' },
          { label: 'New Customers',    value: analytics.new_customers,                           icon: '👤', color: '#22C55E' },
        ].map((s) => (
          <div key={s.label} style={{
            background: '#141414', border: '1px solid #2A2A2A',
            borderRadius: '14px', padding: '14px',
            borderLeft: `3px solid #D4A017`,
            position: 'relative', overflow: 'hidden',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
              <p style={{ fontSize: '9px', color: '#9A9A9A', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '700' }}>
                {s.label}
              </p>
              <span style={{ fontSize: '16px', opacity: 0.6 }}>{s.icon}</span>
            </div>
            <p style={{ fontSize: '28px', fontWeight: '800', color: s.color, lineHeight: 1, marginBottom: '6px' }}>
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Revenue sources — own + platform summary */}
      {revArr.length > 0 && (
        <Card>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'12px' }}>
            <SectionHeading>Revenue by Channel</SectionHeading>
            {totalCommission > 0 && (
              <span style={{ fontSize:'10px', color:'#EF4444', fontWeight:'700' }}>
                -₹{totalCommission.toLocaleString('en-IN')} commission
              </span>
            )}
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
            {revArr.filter(r => r.orders > 0).map(r => (
              <div key={r.label} style={{ display:'flex', alignItems:'center', gap:'10px' }}>
                <span style={{ fontSize:'16px', width:'24px', textAlign:'center', flexShrink:0 }}>{r.icon}</span>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'3px' }}>
                    <span style={{ fontSize:'12px', color:'#F5F5F5', fontWeight:'600' }}>{r.label}</span>
                    <div style={{ textAlign:'right' }}>
                      <span style={{ fontSize:'12px', fontWeight:'700', color: r.commission > 0 ? '#22C55E' : '#D4A017' }}>
                        ₹{r.net.toLocaleString('en-IN')}
                      </span>
                      {r.commission > 0 && (
                        <span style={{ fontSize:'10px', color:'#EF4444', marginLeft:'4px' }}>
                          -{r.commission_pct}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ height:'4px', background:'#2A2A2A', borderRadius:'2px' }}>
                    <div style={{ height:'100%', borderRadius:'2px',
                      background: r.commission > 0 ? '#E63946' : '#22C55E',
                      width: totalRevSources > 0 ? `${Math.round((r.gross/totalRevSources)*100)}%` : '0%',
                    }} />
                  </div>
                </div>
                <span style={{ fontSize:'11px', color:'#9A9A9A', flexShrink:0, width:'28px', textAlign:'right' }}>
                  {r.orders}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Revenue chart */}
      {chartData.length > 0 && (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <div>
              <SectionHeading>Revenue — Last 7 Days</SectionHeading>
              {chartData.length > 0 && (
                <p style={{ fontSize: '11px', color: '#9A9A9A', marginTop: '2px' }}>
                  Peak: ₹{Math.max(...chartData).toLocaleString('en-IN')}
                </p>
              )}
            </div>
          </div>
          <RevenueChart data={chartData} labels={chartLabels} />
        </Card>
      )}

      {/* Top items */}
      {topItems.length > 0 && (
        <Card>
          <SectionHeading>Top Selling Today</SectionHeading>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {topItems.map((item, i) => (
              <div key={item.name}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '5px' }}>
                  <div style={{
                    width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                    background: i === 0 ? 'rgba(212,160,23,0.15)' : '#1C1C1C',
                    border: `1px solid ${i === 0 ? '#D4A017' : '#2A2A2A'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '12px', fontWeight: '800',
                    color: i === 0 ? '#D4A017' : '#9A9A9A',
                  }}>
                    {i + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '13px', fontWeight: '600', color: '#F5F5F5' }}>{item.name}</p>
                    <p style={{ fontSize: '10px', color: '#9A9A9A' }}>{item.orders} orders today</p>
                  </div>
                  <span style={{ fontSize: '13px', fontWeight: '700', color: '#D4A017', flexShrink: 0 }}>
                    ₹{item.revenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div style={{ height: '4px', background: '#1C1C1C', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: '2px',
                    background: i === 0 ? '#D4A017' : '#E63946',
                    width: `${(item.orders / maxOrders) * 100}%`,
                    transition: 'width 0.5s',
                  }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Peak hours */}
      {peakData.length > 0 && (
        <Card>
          <SectionHeading>Peak Hours — Today</SectionHeading>
          <PeakHeatmap data={peakData} labels={peakLabels} />
        </Card>
      )}

    </div>
  );
}

// ── TAB: ORDERS ───────────────────────────────────────────────────────────────

function OrdersTab() {
  const [statusFilter, setStatusFilter] = useState<OrderFilter>('all');
  const [dateFilter,   setDateFilter]   = useState<DateFilter>('today');
  const [orders, setOrders] = useState<{
    id: number; table_number: string | null; status: string; total_amount: number;
    source: string; created_at: string; whatsapp: string | null;
    items: { name: string; price: number; quantity: number }[];
  }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setLoading(true);
        const url = statusFilter === 'all'
          ? 'http://localhost:8000/api/owner/spice-garden/orders'
          : `http://localhost:8000/api/owner/spice-garden/orders?status=${statusFilter}`;
        const res = await fetch(url, { headers: authHeaders() });
        if (!res.ok) throw new Error('Failed to fetch orders');
        const data = await res.json();
        // API returns { total, orders: [...] }
        setOrders(Array.isArray(data) ? data : (data.orders ?? []));
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load orders');
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [statusFilter]);

  function formatTime(iso: string) {
    try {
      return parseUTC(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return iso;
    }
  }

  const completedRevenue = orders
    .filter(o => o.status === 'completed')
    .reduce((s, o) => s + o.total_amount, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

      {/* Status filter row */}
      <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
        {(['all','pending','confirmed','preparing','ready','completed'] as OrderFilter[]).map(f => (
          <Pill key={f} active={statusFilter === f} onClick={() => setStatusFilter(f)}>
            {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
          </Pill>
        ))}
      </div>

      {/* Date filter */}
      <div style={{ display: 'flex', gap: '4px', alignSelf: 'flex-end' }}>
        {(['today','week','month'] as DateFilter[]).map(d => (
          <button key={d} onClick={() => setDateFilter(d)} style={{
            fontSize: '11px', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer',
            background: dateFilter === d ? '#1C1C1C' : 'transparent',
            color: dateFilter === d ? '#F5F5F5' : '#9A9A9A',
            border: `1px solid ${dateFilter === d ? '#2A2A2A' : 'transparent'}`,
          }}>
            {d === 'today' ? 'Today' : d === 'week' ? 'This Week' : 'This Month'}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#9A9A9A' }}>Loading...</div>
      ) : error ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#EF4444' }}>{error}</div>
      ) : orders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 16px', background: '#141414',
          border: '1px solid #2A2A2A', borderRadius: '16px' }}>
          <p style={{ fontSize: '32px', marginBottom: '8px' }}>📋</p>
          <p style={{ color: '#9A9A9A', fontSize: '14px' }}>No {statusFilter === 'all' ? '' : statusFilter} orders</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {orders.map(order => {
            const cfg = STATUS_CFG[order.status] || STATUS_CFG.completed;
            return (
              <div key={order.id} style={{
                background: '#141414', borderRadius: '14px',
                border: `1px solid ${cfg.border}`,
                borderLeft: `4px solid ${cfg.color}`,
                padding: '14px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                      <span style={{ fontWeight: '700', color: '#F5F5F5', fontSize: '14px' }}>#{order.id}</span>
                      {order.table_number && (
                        <span style={{
                          background: 'rgba(212,160,23,0.12)', border: '1px solid rgba(212,160,23,0.25)',
                          color: '#D4A017', fontSize: '10px', fontWeight: '700',
                          padding: '2px 8px', borderRadius: '4px',
                        }}>T{order.table_number}</span>
                      )}
                      {order.source && (
                        <span style={{
                          background: '#1C1C1C', border: '1px solid #2A2A2A',
                          color: '#9A9A9A', fontSize: '10px', fontWeight: '600',
                          padding: '2px 8px', borderRadius: '4px',
                        }}>{order.source.replace('_', ' ')}</span>
                      )}
                    </div>
                    <p style={{ fontSize: '11px', color: '#9A9A9A' }}>{formatTime(order.created_at)}</p>
                  </div>
                  <span style={{
                    fontSize: '10px', fontWeight: '700', padding: '4px 10px',
                    borderRadius: '999px', background: cfg.bg, color: cfg.color,
                    border: `1px solid ${cfg.border}`,
                    textTransform: 'uppercase', letterSpacing: '0.05em',
                  }}>
                    {order.status}
                  </span>
                </div>

                <p style={{ fontSize: '12px', color: '#9A9A9A', marginBottom: '10px', lineHeight: '1.4' }}>
                  {order.items?.map(i => `${i.name} ×${i.quantity}`).join(', ') ?? '—'}
                </p>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  paddingTop: '10px', borderTop: '1px solid #2A2A2A' }}>
                  <span style={{ fontSize: '11px', color: '#9A9A9A' }}>
                    {order.items?.length ?? 0} items · {order.whatsapp ? maskWA(order.whatsapp) : 'Guest'}
                  </span>
                  <span style={{ fontSize: '15px', fontWeight: '700', color: '#D4A017' }}>
                    ₹{order.total_amount}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky summary */}
      <div style={{
        position: 'sticky', bottom: 0,
        background: 'rgba(20,20,20,0.95)', backdropFilter: 'blur(12px)',
        border: '1px solid #2A2A2A', borderRadius: '12px',
        padding: '12px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: '8px',
      }}>
        <div>
          <p style={{ fontSize: '9px', color: '#9A9A9A', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: '700', marginBottom: '2px' }}>
            Today&apos;s Pulse
          </p>
          <p style={{ fontSize: '14px', fontWeight: '700', color: '#F5F5F5' }}>
            {orders.length} orders ·{' '}
            <span style={{ color: '#D4A017' }}>₹{completedRevenue.toLocaleString('en-IN')} completed</span>
          </p>
        </div>
        <button style={{
          background: '#D4A017', color: '#0A0A0A', fontWeight: '700',
          fontSize: '11px', padding: '8px 16px', borderRadius: '8px',
          border: 'none', cursor: 'pointer',
        }}>
          Download Report
        </button>
      </div>
    </div>
  );
}

// ── TAB: CUSTOMERS ────────────────────────────────────────────────────────────

function CustomersTab() {
  const [filter,     setFilter]     = useState<CustomerFilter>('all');
  const [search,     setSearch]     = useState('');
  const [customers, setCustomers]   = useState<{
    id: string; whatsapp: string; visit_count: number;
    total_spend: number; last_seen: string; is_junk: boolean;
  }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        setLoading(true);
        const res = await fetch('http://localhost:8000/api/owner/spice-garden/customers', { headers: authHeaders() });
        if (!res.ok) throw new Error('Failed to fetch customers');
        const data = await res.json();
        // API returns { total, junk_count, customers: [...] }
        const list = Array.isArray(data) ? data : (data.customers ?? []);
        setCustomers(list);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load customers');
      } finally {
        setLoading(false);
      }
    };
    fetchCustomers();
  }, []);

  function getInitials(wa: string) {
    if (!wa) return '?';
    const digits = wa.replace(/\D/g, '');
    return digits.slice(-2).toUpperCase();
  }

  function getLastSeenLabel(lastSeen: string) {
    if (!lastSeen) return 'Unknown';
    try {
      const diff = Date.now() - parseUTC(lastSeen).getTime();
      const days = Math.floor(diff / 86400000);
      if (days === 0) return 'Today';
      if (days === 1) return 'Yesterday';
      if (days < 7) return `${days} days ago`;
      if (days < 30) return `${Math.floor(days/7)} week${Math.floor(days/7) > 1 ? 's' : ''} ago`;
      return `${Math.floor(days/30)} month${Math.floor(days/30) > 1 ? 's' : ''} ago`;
    } catch {
      return lastSeen;
    }
  }

  const filtered = customers.filter(c => {
    const isVip = c.visit_count >= 5;
    const lastSeenLabel = getLastSeenLabel(c.last_seen);
    const isInactive = lastSeenLabel.includes('week') || lastSeenLabel.includes('month');
    const matchesFilter =
      filter === 'all'      ? true :
      filter === 'vip'      ? isVip :
      filter === 'new'      ? c.visit_count <= 1 :
      filter === 'inactive' ? isInactive :
      true;
    const matchesSearch = c.whatsapp.includes(search);
    return matchesFilter && matchesSearch;
  });

  const junkCount = customers.length > 0
    ? Math.max(0, customers.filter((_, i) => i < 0).length) // placeholder
    : 0;

  const totalCustomers = customers.length;
  const repeatCount = customers.filter(c => c.visit_count > 1).length;
  const repeatRate = totalCustomers > 0 ? Math.round((repeatCount / totalCustomers) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
        {[
          { label: 'Total',  value: totalCustomers, color: '#F5F5F5' },
          { label: 'Repeat', value: repeatCount,    color: '#22C55E' },
          { label: 'Rate',   value: `${repeatRate}%`, color: '#D4A017' },
        ].map(s => (
          <div key={s.label} style={{
            background: '#141414', border: '1px solid #2A2A2A',
            borderLeft: '3px solid #D4A017',
            borderRadius: '12px', padding: '12px',
          }}>
            <p style={{ fontSize: '9px', color: '#9A9A9A', textTransform: 'uppercase',
              letterSpacing: '0.08em', fontWeight: '700', marginBottom: '4px' }}>
              {s.label}
            </p>
            <p style={{ fontSize: '24px', fontWeight: '800', color: s.color, lineHeight: 1 }}>
              {loading ? '…' : s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div style={{ position: 'relative' }}>
        <span style={{
          position: 'absolute', left: '12px', top: '50%',
          transform: 'translateY(-50%)', fontSize: '14px', color: '#9A9A9A',
        }}>🔍</span>
        <input
          type="text"
          placeholder="Search by WhatsApp number..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            width: '100%', background: '#1C1C1C', border: '1px solid #2A2A2A',
            borderRadius: '10px', padding: '10px 12px 10px 34px',
            color: '#F5F5F5', fontSize: '13px', outline: 'none',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Filter chips */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {(['all','vip','new','inactive'] as CustomerFilter[]).map(f => (
          <Pill key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All Guests' : f === 'vip' ? 'VIP (5+ visits)' : f === 'new' ? 'New' : 'Inactive'}
          </Pill>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#9A9A9A' }}>Loading...</div>
      ) : error ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#EF4444' }}>{error}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filtered.map((c) => {
            const isVip = c.visit_count >= 5;
            const lastSeenLabel = getLastSeenLabel(c.last_seen);
            const stamps = Math.min(5, c.visit_count);
            const initials = getInitials(c.whatsapp);
            return (
              <div key={c.id} style={{
                background: '#141414', border: `1px solid ${isVip ? 'rgba(212,160,23,0.3)' : '#2A2A2A'}`,
                borderRadius: '14px', padding: '14px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      width: '44px', height: '44px', borderRadius: '50%', flexShrink: 0,
                      background: 'linear-gradient(135deg, #D4A017, #E63946)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: '800', color: '#fff', fontSize: '14px',
                    }}>
                      {initials}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: '700', color: '#F5F5F5', fontSize: '14px' }}>
                          Customer
                        </span>
                        {isVip && (
                          <span style={{
                            fontSize: '9px', fontWeight: '700', padding: '2px 7px',
                            borderRadius: '999px', background: 'rgba(212,160,23,0.15)',
                            color: '#D4A017', border: '1px solid rgba(212,160,23,0.3)',
                            letterSpacing: '0.05em', textTransform: 'uppercase',
                          }}>VIP</span>
                        )}
                      </div>
                      <p style={{ fontSize: '11px', color: '#9A9A9A', fontFamily: 'monospace', marginTop: '1px' }}>
                        {maskWA(c.whatsapp)}
                      </p>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: '16px', fontWeight: '800', color: '#D4A017' }}>
                      ₹{c.total_spend.toLocaleString('en-IN')}
                    </p>
                    <p style={{ fontSize: '10px', color: '#9A9A9A' }}>{c.visit_count} visits</p>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  paddingTop: '10px', borderTop: '1px solid #2A2A2A' }}>
                  <p style={{ fontSize: '11px', color: '#9A9A9A' }}>Last visit: {lastSeenLabel}</p>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[1,2,3,4,5].map(n => (
                      <div key={n} style={{
                        width: '10px', height: '10px', borderRadius: '50%',
                        background: n <= stamps ? '#E63946' : '#2A2A2A',
                        boxShadow: n <= stamps ? '0 0 6px rgba(230,57,70,0.4)' : 'none',
                        transition: 'background 0.2s',
                      }} />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── TAB: REVIEWS ──────────────────────────────────────────────────────────────

function ReviewsTab() {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [summary, setSummary] = useState<{
    average: number; total: number;
    distribution: Record<string, number>;
    funnel: { in_app_reviews: number; positive_reviews: number; google_taps: number };
    recent: { id: number; rating: number; comment: string; whatsapp: string | null; sent_to_google: boolean; created_at: string }[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        setLoading(true);
        const res = await fetch('http://localhost:8000/api/owner/spice-garden/reviews/summary', { headers: authHeaders() });
        if (!res.ok) throw new Error('Failed to fetch reviews');
        const data = await res.json();
        setSummary(data);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load reviews');
      } finally {
        setLoading(false);
      }
    };
    fetchReviews();
  }, []);

  if (loading) return <div style={{ color: '#9A9A9A', textAlign: 'center', padding: '48px' }}>Loading...</div>;
  if (error) return <div style={{ color: '#EF4444', textAlign: 'center', padding: '48px' }}>{error}</div>;
  if (!summary) return null;

  // distribution is {"1":0,"2":0,"3":1,"4":3,"5":7}
  const dist = [5,4,3,2,1].map(s => ({
    stars: s,
    count: summary.distribution[String(s)] || 0,
  }));
  const maxDist = Math.max(...dist.map(d => d.count), 1);

  const filtered = (summary.recent || []).filter(r => {
    if (filter === 'all')      return true;
    if (filter === 'google')   return r.sent_to_google;
    if (filter === 'private')  return !r.sent_to_google;
    if (filter === 'critical') return r.rating <= 2;
    return true;
  });

  function getInitials(wa: string | null) {
    if (!wa) return '?';
    const digits = wa.replace(/\D/g, '');
    return digits.slice(-2);
  }

  function formatTimeAgo(iso: string) {
    try {
      const diff = Date.now() - parseUTC(iso).getTime();
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);
      if (hours < 1) return 'Just now';
      if (hours < 24) return `${hours}h ago`;
      if (days === 1) return 'Yesterday';
      return `${days} days ago`;
    } catch { return iso; }
  }

  const convRate = summary.total > 0
    ? Math.round((summary.funnel.google_taps / summary.total) * 100)
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>

        {/* Rating summary */}
        <Card>
          <SectionHeading>Customer Sentiment</SectionHeading>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', marginBottom: '16px' }}>
            <span style={{ fontSize: '48px', fontWeight: '800', color: '#F5F5F5', lineHeight: 1 }}>
              {(summary.average ?? 0).toFixed(1)}
            </span>
            <div>
              <Stars rating={Math.round(summary.average ?? 0)} size={18} />
              <p style={{ fontSize: '11px', color: '#9A9A9A', marginTop: '4px' }}>
                Based on {summary.total} reviews
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {dist.map(d => (
              <div key={d.stars} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', color: '#9A9A9A', width: '12px', textAlign: 'right' }}>{d.stars}</span>
                <span style={{ fontSize: '11px', color: '#D4A017' }}>★</span>
                <div style={{ flex: 1, height: '6px', background: '#1C1C1C', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', background: '#E63946', borderRadius: '3px',
                    width: `${(d.count / maxDist) * 100}%`,
                    transition: 'width 0.5s',
                  }} />
                </div>
                <span style={{ fontSize: '11px', color: '#9A9A9A', width: '20px' }}>{d.count}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Google funnel */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
            <SectionHeading>Google Review Funnel 🗺️</SectionHeading>
            <span style={{
              fontSize: '10px', fontWeight: '700', padding: '4px 10px',
              borderRadius: '999px', background: 'rgba(34,197,94,0.12)',
              color: '#22C55E', border: '1px solid rgba(34,197,94,0.3)',
            }}>
              {convRate}% CONVERSION
            </span>
          </div>
          <p style={{ fontSize: '11px', color: '#9A9A9A', marginBottom: '16px', lineHeight: '1.5' }}>
            Automated smart filter: only 4★+ ratings shown the Google link.
            Negative reviews stay private.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '16px' }}>
            {[
              { label: 'In-App Reviews', value: summary.total,                     color: '#F5F5F5' },
              { label: 'Eligible (4★+)', value: summary.funnel.positive_reviews,  color: '#D4A017' },
              { label: 'Critical (1-2★)', value: dist.filter(d => d.stars <= 2).reduce((s, d) => s + d.count, 0), color: '#EF4444' },
            ].map((s, i) => (
              <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                <div style={{ textAlign: 'center', flex: 1 }}>
                  <p style={{ fontSize: '24px', fontWeight: '800', color: s.color, lineHeight: 1, marginBottom: '4px' }}>
                    {s.value}
                  </p>
                  <p style={{ fontSize: '9px', color: '#9A9A9A', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '700' }}>
                    {s.label}
                  </p>
                </div>
                {i < 2 && <span style={{ color: '#2A2A2A', fontSize: '18px', flexShrink: 0 }}>→</span>}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Filter chips */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {(['all','google','private','critical'] as ReviewFilter[]).map(f => (
          <Pill key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All Reviews' : f === 'google' ? 'Sent to Google' : f === 'private' ? 'Private' : 'Critical (1-2★)'}
          </Pill>
        ))}
      </div>

      {/* Review list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtered.map((r) => {
          const isGoogle = r.sent_to_google;
          const initials = getInitials(r.whatsapp);
          return (
            <div key={r.id} style={{
              background: '#141414', borderRadius: '14px',
              border: `1px solid ${r.rating <= 2 ? 'rgba(239,68,68,0.3)' : '#2A2A2A'}`,
              borderLeft: `3px solid ${r.rating <= 2 ? '#EF4444' : isGoogle ? '#22C55E' : '#2A2A2A'}`,
              padding: '14px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
                    background: '#1C1C1C', border: '1px solid #2A2A2A',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: '700', color: '#D4A017', fontSize: '12px',
                  }}>
                    {initials}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                      <span style={{ fontWeight: '600', color: '#F5F5F5', fontSize: '13px' }}>
                        {r.whatsapp ? maskWA(r.whatsapp) : 'Guest'}
                      </span>
                    </div>
                    <Stars rating={r.rating} size={13} />
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  {isGoogle ? (
                    <span style={{ fontSize: '10px', color: '#22C55E', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '3px' }}>
                      ✓ Google
                    </span>
                  ) : (
                    <span style={{ fontSize: '10px', color: '#9A9A9A', display: 'flex', alignItems: 'center', gap: '3px' }}>
                      🔒 Private
                    </span>
                  )}
                  <p style={{ fontSize: '10px', color: '#9A9A9A', marginTop: '2px' }}>{formatTimeAgo(r.created_at)}</p>
                </div>
              </div>
              {r.comment && (
                <p style={{
                  fontSize: '13px', color: '#F5F5F5', fontStyle: 'italic',
                  borderLeft: '2px solid #2A2A2A', paddingLeft: '10px',
                  lineHeight: '1.5', margin: 0,
                }}>
                  &ldquo;{r.comment}&rdquo;
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── TAB: MENU ─────────────────────────────────────────────────────────────────

type MenuItem = {
  id: number; name: string; description: string; price: number;
  image_url: string | null; category: string; category_id: number;
  is_veg: boolean; is_jain: boolean; is_halal: boolean;
  is_available: boolean; is_bestseller: boolean;
  prep_time_mins: number; display_order: number;
};
type MenuItemForm = {
  name?: string; description?: string; price?: number;
  prep_time_mins?: number; is_available?: boolean; is_bestseller?: boolean;
  is_veg?: boolean; is_jain?: boolean; is_halal?: boolean;
  image_url?: string | null; category_id?: number;
};

const EMPTY_ITEM_FORM = {
  name: '', price: '', description: '', category_id: '',
  is_veg: false, is_jain: false, is_halal: false,
  prep_time_mins: '15', is_bestseller: false,
};

function MenuTab() {
  const [items, setItems]           = useState<MenuItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId]   = useState<number | null>(null);
  const [addForm, setAddForm]       = useState({ ...EMPTY_ITEM_FORM });
  const [editForm, setEditForm]     = useState<MenuItemForm>({});
  const [savingId, setSavingId]     = useState<number | 'new' | null>(null);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:8000/api/owner/spice-garden/menu', { headers: authHeaders() });
      if (!res.ok) throw new Error('Failed to fetch menu');
      const data = await res.json();
      // API returns {categories: [{name, items: [...]}]} — flatten to list with category name
      const flat: MenuItem[] = [];
      if (data.categories) {
        data.categories.forEach((cat: { name: string; items: MenuItem[] }) => {
          cat.items.forEach(item => flat.push({ ...item, category: cat.name }));
        });
      }
      setItems(flat);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchItems(); }, []);

  async function toggleAvailable(item: MenuItem) {
    setSavingId(item.id);
    try {
      await fetch(`http://localhost:8000/api/owner/spice-garden/menu/items/${item.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ is_available: !item.is_available }),
      });
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, is_available: !i.is_available } : i));
    } catch {}
    setSavingId(null);
  }

  async function saveEdit(id: number) {
    setSavingId(id);
    try {
      await fetch(`http://localhost:8000/api/owner/spice-garden/menu/items/${id}`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify(editForm),
      });
      setEditingId(null);
      await fetchItems();
    } catch {}
    setSavingId(null);
  }

  async function deleteItem(id: number) {
    if (!confirm('Delete this item?')) return;
    try {
      await fetch(`http://localhost:8000/api/owner/spice-garden/menu/items/${id}`, {
        method: 'DELETE', headers: authHeaders(),
      });
      await fetchItems();
    } catch {}
  }

  async function addItem() {
    if (!addForm.name || !addForm.price) return;
    setSavingId('new');
    try {
      await fetch('http://localhost:8000/api/owner/spice-garden/menu/items', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          ...addForm,
          price: parseFloat(addForm.price),
          prep_time_mins: parseInt(addForm.prep_time_mins) || 15,
        }),
      });
      setAddForm({ ...EMPTY_ITEM_FORM });
      setShowAddForm(false);
      await fetchItems();
    } catch {}
    setSavingId(null);
  }

  // Group by category
  const categories = Array.from(new Set(items.map(i => i.category || 'Uncategorized')));

  const inputStyle: React.CSSProperties = {
    width: '100%', background: '#0A0A0A', border: '1px solid #2A2A2A',
    borderRadius: '8px', padding: '8px 10px', color: '#F5F5F5',
    fontSize: '12px', outline: 'none', boxSizing: 'border-box',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

      {/* Header + Add button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionHeading>Menu Items ({items.length})</SectionHeading>
        <button onClick={() => setShowAddForm(v => !v)} style={{
          background: '#E63946', color: '#fff', fontWeight: '700',
          fontSize: '12px', padding: '8px 16px', borderRadius: '10px',
          border: 'none', cursor: 'pointer',
        }}>
          {showAddForm ? '✕ Cancel' : '+ Add Item'}
        </button>
      </div>

      {/* Add item form */}
      {showAddForm && (
        <Card style={{ border: '1px solid rgba(230,57,70,0.3)' }}>
          <SectionHeading>New Menu Item</SectionHeading>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Name *</label>
                <input style={inputStyle} value={addForm.name} onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))} placeholder="Dal Makhani" />
              </div>
              <div>
                <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Price (₹) *</label>
                <input style={inputStyle} type="number" value={addForm.price} onChange={e => setAddForm(f => ({ ...f, price: e.target.value }))} placeholder="320" />
              </div>
            </div>
            <div>
              <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Description</label>
              <input style={inputStyle} value={addForm.description} onChange={e => setAddForm(f => ({ ...f, description: e.target.value }))} placeholder="Slow-cooked black lentils..." />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Category ID</label>
                <input style={inputStyle} value={addForm.category_id} onChange={e => setAddForm(f => ({ ...f, category_id: e.target.value }))} placeholder="cat-1" />
              </div>
              <div>
                <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Prep Time (mins)</label>
                <input style={inputStyle} type="number" value={addForm.prep_time_mins} onChange={e => setAddForm(f => ({ ...f, prep_time_mins: e.target.value }))} placeholder="15" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              {[
                { key: 'is_veg', label: '🟢 Veg' },
                { key: 'is_jain', label: '⚪ Jain' },
                { key: 'is_halal', label: '🌙 Halal' },
                { key: 'is_bestseller', label: '🔥 Bestseller' },
              ].map(opt => (
                <label key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px', color: '#F5F5F5' }}>
                  <input type="checkbox"
                    checked={!!addForm[opt.key as keyof typeof addForm]}
                    onChange={e => setAddForm(f => ({ ...f, [opt.key]: e.target.checked }))}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
            <button onClick={addItem} disabled={savingId === 'new'} style={{
              background: '#E63946', color: '#fff', fontWeight: '700', fontSize: '13px',
              padding: '10px', borderRadius: '10px', border: 'none', cursor: 'pointer',
              opacity: savingId === 'new' ? 0.6 : 1,
            }}>
              {savingId === 'new' ? 'Saving...' : 'Add Item'}
            </button>
          </div>
        </Card>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#9A9A9A' }}>Loading...</div>
      ) : error ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#EF4444' }}>{error}</div>
      ) : (
        categories.map(cat => {
          const catItems = items.filter(i => (i.category || 'Uncategorized') === cat);
          return (
            <div key={cat}>
              <div style={{ fontSize: '11px', color: '#D4A017', fontWeight: '700', textTransform: 'uppercase',
                letterSpacing: '0.1em', marginBottom: '8px', paddingLeft: '4px' }}>
                {cat} ({catItems.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {catItems.map(item => (
                  <div key={item.id} style={{
                    background: '#141414', border: `1px solid ${!item.is_available ? 'rgba(154,154,154,0.2)' : '#2A2A2A'}`,
                    borderRadius: '12px', padding: '12px',
                    opacity: item.is_available ? 1 : 0.6,
                  }}>
                    {editingId === item.id ? (
                      /* Edit form */
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div>
                            <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Name</label>
                            <input style={inputStyle} value={editForm.name ?? item.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
                          </div>
                          <div>
                            <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Price (₹)</label>
                            <input style={inputStyle} type="number" value={editForm.price ?? item.price} onChange={e => setEditForm(f => ({ ...f, price: parseFloat(e.target.value) || 0 }))} />
                          </div>
                        </div>
                        <div>
                          <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Description</label>
                          <input style={inputStyle} value={editForm.description ?? item.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} />
                        </div>
                        <div>
                          <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Prep Time (mins)</label>
                          <input style={inputStyle} type="number" value={editForm.prep_time_mins ?? item.prep_time_mins} onChange={e => setEditForm(f => ({ ...f, prep_time_mins: parseInt(e.target.value) || 15 }))} />
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button onClick={() => saveEdit(item.id)} disabled={savingId === item.id} style={{
                            flex: 1, background: '#22C55E', color: '#fff', fontWeight: '700',
                            fontSize: '12px', padding: '8px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                          }}>{savingId === item.id ? 'Saving...' : 'Save'}</button>
                          <button onClick={() => { setEditingId(null); setEditForm({}); }} style={{
                            flex: 1, background: '#1C1C1C', color: '#9A9A9A', fontWeight: '700',
                            fontSize: '12px', padding: '8px', borderRadius: '8px', border: '1px solid #2A2A2A', cursor: 'pointer',
                          }}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      /* Item row */
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {/* Image / placeholder */}
                        <div style={{
                          width: '48px', height: '48px', borderRadius: '8px', flexShrink: 0,
                          background: '#1C1C1C', border: '1px solid #2A2A2A',
                          overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {item.image_url
                            ? <img src={item.image_url.startsWith('http') ? item.image_url : `http://localhost:8000${item.image_url}`} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            : <span style={{ fontSize: '20px' }}>🍽️</span>
                          }
                        </div>
                        {/* Info */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                            <span style={{ fontSize: '13px', fontWeight: '700', color: '#F5F5F5', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.name}
                            </span>
                            {item.is_veg && <span style={{ fontSize: '10px' }}>🟢</span>}
                            {item.is_bestseller && <span style={{ fontSize: '10px' }}>🔥</span>}
                          </div>
                          <span style={{ fontSize: '13px', fontWeight: '700', color: '#D4A017' }}>₹{item.price}</span>
                          {item.prep_time_mins > 0 && (
                            <span style={{ fontSize: '10px', color: '#9A9A9A', marginLeft: '6px' }}>· {item.prep_time_mins}m</span>
                          )}
                        </div>
                        {/* Controls */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          <Toggle on={item.is_available} onChange={() => toggleAvailable(item)} />
                          <button onClick={() => { setEditingId(item.id); setEditForm({ name: item.name, price: item.price, description: item.description, prep_time_mins: item.prep_time_mins }); }} style={{
                            background: '#1C1C1C', border: '1px solid #2A2A2A', borderRadius: '6px',
                            color: '#9A9A9A', fontSize: '11px', padding: '4px 8px', cursor: 'pointer',
                          }}>Edit</button>
                          <button onClick={() => deleteItem(item.id)} style={{
                            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
                            borderRadius: '6px', color: '#EF4444', fontSize: '11px', padding: '4px 8px', cursor: 'pointer',
                          }}>Del</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

// ── TAB: OFFERS ───────────────────────────────────────────────────────────────

type Offer = {
  id: string; label: string; title: string; subtitle: string;
  color: string; is_active: boolean; display_order: number;
};

const OFFER_COLOR_PRESETS = ['#E63946', '#D4A017', '#2563EB', '#16A34A', '#7C3AED'];
const EMPTY_OFFER_FORM = { label: '', title: '', subtitle: '', color: '#E63946' };

function OffersTab() {
  const [offers, setOffers]           = useState<Offer[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId]     = useState<string | null>(null);
  const [addForm, setAddForm]         = useState({ ...EMPTY_OFFER_FORM });
  const [editForm, setEditForm]       = useState<Partial<Offer>>({});
  const [savingId, setSavingId]       = useState<string | null>(null);

  const fetchOffers = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:8000/api/owner/spice-garden/offers', { headers: authHeaders() });
      if (!res.ok) throw new Error('Failed to fetch offers');
      const data = await res.json();
      setOffers(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load offers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOffers(); }, []);

  async function toggleActive(offer: Offer) {
    setSavingId(offer.id);
    try {
      await fetch(`http://localhost:8000/api/owner/spice-garden/offers/${offer.id}`, {
        method: 'PATCH', headers: authHeaders(),
        body: JSON.stringify({ is_active: !offer.is_active }),
      });
      setOffers(prev => prev.map(o => o.id === offer.id ? { ...o, is_active: !o.is_active } : o));
    } catch {}
    setSavingId(null);
  }

  async function saveEdit(id: string) {
    setSavingId(id);
    try {
      await fetch(`http://localhost:8000/api/owner/spice-garden/offers/${id}`, {
        method: 'PATCH', headers: authHeaders(),
        body: JSON.stringify(editForm),
      });
      setEditingId(null);
      setEditForm({});
      await fetchOffers();
    } catch {}
    setSavingId(null);
  }

  async function deleteOffer(id: string) {
    if (!confirm('Delete this offer?')) return;
    try {
      await fetch(`http://localhost:8000/api/owner/spice-garden/offers/${id}`, {
        method: 'DELETE', headers: authHeaders(),
      });
      await fetchOffers();
    } catch {}
  }

  async function addOffer() {
    if (!addForm.title) return;
    setSavingId('new');
    try {
      await fetch('http://localhost:8000/api/owner/spice-garden/offers', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify(addForm),
      });
      setAddForm({ ...EMPTY_OFFER_FORM });
      setShowAddForm(false);
      await fetchOffers();
    } catch {}
    setSavingId(null);
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', background: '#0A0A0A', border: '1px solid #2A2A2A',
    borderRadius: '8px', padding: '8px 10px', color: '#F5F5F5',
    fontSize: '12px', outline: 'none', boxSizing: 'border-box',
  };

  function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
    return (
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
        {OFFER_COLOR_PRESETS.map(c => (
          <button key={c} onClick={() => onChange(c)} style={{
            width: '24px', height: '24px', borderRadius: '50%', background: c,
            border: value === c ? '3px solid #F5F5F5' : '2px solid transparent',
            cursor: 'pointer', flexShrink: 0,
          }} />
        ))}
        <input type="color" value={value} onChange={e => onChange(e.target.value)}
          style={{ width: '24px', height: '24px', borderRadius: '50%', border: 'none', cursor: 'pointer', background: 'none' }} />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

      {/* Header + Add button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionHeading>Offers & Promotions ({offers.length})</SectionHeading>
        <button onClick={() => setShowAddForm(v => !v)} style={{
          background: '#E63946', color: '#fff', fontWeight: '700',
          fontSize: '12px', padding: '8px 16px', borderRadius: '10px',
          border: 'none', cursor: 'pointer',
        }}>
          {showAddForm ? '✕ Cancel' : '+ Add Offer'}
        </button>
      </div>

      {/* Add offer form */}
      {showAddForm && (
        <Card style={{ border: '1px solid rgba(230,57,70,0.3)' }}>
          <SectionHeading>New Offer</SectionHeading>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Label (badge)</label>
                <input style={inputStyle} value={addForm.label} onChange={e => setAddForm(f => ({ ...f, label: e.target.value }))} placeholder="🎉 NEW" />
              </div>
              <div>
                <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Title *</label>
                <input style={inputStyle} value={addForm.title} onChange={e => setAddForm(f => ({ ...f, title: e.target.value }))} placeholder="Happy Hours" />
              </div>
            </div>
            <div>
              <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Subtitle</label>
              <input style={inputStyle} value={addForm.subtitle} onChange={e => setAddForm(f => ({ ...f, subtitle: e.target.value }))} placeholder="20% off 3pm–6pm" />
            </div>
            <div>
              <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Accent Color</label>
              <ColorPicker value={addForm.color} onChange={c => setAddForm(f => ({ ...f, color: c }))} />
            </div>
            <button onClick={addOffer} disabled={savingId === 'new'} style={{
              background: '#E63946', color: '#fff', fontWeight: '700', fontSize: '13px',
              padding: '10px', borderRadius: '10px', border: 'none', cursor: 'pointer',
              opacity: savingId === 'new' ? 0.6 : 1,
            }}>
              {savingId === 'new' ? 'Saving...' : 'Add Offer'}
            </button>
          </div>
        </Card>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#9A9A9A' }}>Loading...</div>
      ) : error ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#EF4444' }}>{error}</div>
      ) : offers.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 16px', background: '#141414',
          border: '1px solid #2A2A2A', borderRadius: '16px' }}>
          <p style={{ fontSize: '32px', marginBottom: '8px' }}>🎁</p>
          <p style={{ color: '#9A9A9A', fontSize: '14px' }}>No offers yet. Add your first promotion!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {offers.map(offer => (
            <div key={offer.id} style={{
              background: '#141414', borderRadius: '12px',
              border: '1px solid #2A2A2A',
              borderLeft: `4px solid ${offer.color}`,
              padding: '12px',
              opacity: offer.is_active ? 1 : 0.55,
            }}>
              {editingId === offer.id ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Label</label>
                      <input style={inputStyle} value={editForm.label ?? offer.label} onChange={e => setEditForm(f => ({ ...f, label: e.target.value }))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Title</label>
                      <input style={inputStyle} value={editForm.title ?? offer.title} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} />
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Subtitle</label>
                    <input style={inputStyle} value={editForm.subtitle ?? offer.subtitle} onChange={e => setEditForm(f => ({ ...f, subtitle: e.target.value }))} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10px', color: '#9A9A9A', fontWeight: '700', display: 'block', marginBottom: '6px' }}>Color</label>
                    <ColorPicker value={editForm.color ?? offer.color} onChange={c => setEditForm(f => ({ ...f, color: c }))} />
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => saveEdit(offer.id)} disabled={savingId === offer.id} style={{
                      flex: 1, background: '#22C55E', color: '#fff', fontWeight: '700',
                      fontSize: '12px', padding: '8px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                    }}>{savingId === offer.id ? 'Saving...' : 'Save'}</button>
                    <button onClick={() => { setEditingId(null); setEditForm({}); }} style={{
                      flex: 1, background: '#1C1C1C', color: '#9A9A9A', fontWeight: '700',
                      fontSize: '12px', padding: '8px', borderRadius: '8px', border: '1px solid #2A2A2A', cursor: 'pointer',
                    }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      {offer.label && (
                        <span style={{
                          fontSize: '10px', fontWeight: '700', padding: '2px 8px',
                          borderRadius: '999px', background: `${offer.color}22`,
                          color: offer.color, border: `1px solid ${offer.color}55`,
                        }}>{offer.label}</span>
                      )}
                    </div>
                    <p style={{ fontSize: '14px', fontWeight: '700', color: '#F5F5F5', marginBottom: '2px' }}>{offer.title}</p>
                    {offer.subtitle && (
                      <p style={{ fontSize: '11px', color: '#9A9A9A' }}>{offer.subtitle}</p>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <Toggle on={offer.is_active} onChange={() => toggleActive(offer)} />
                    <button onClick={() => { setEditingId(offer.id); setEditForm({ label: offer.label, title: offer.title, subtitle: offer.subtitle, color: offer.color }); }} style={{
                      background: '#1C1C1C', border: '1px solid #2A2A2A', borderRadius: '6px',
                      color: '#9A9A9A', fontSize: '11px', padding: '4px 8px', cursor: 'pointer',
                    }}>Edit</button>
                    <button onClick={() => deleteOffer(offer.id)} style={{
                      background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
                      borderRadius: '6px', color: '#EF4444', fontSize: '11px', padding: '4px 8px', cursor: 'pointer',
                    }}>Del</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── TAB: SETTINGS ─────────────────────────────────────────────────────────────

// ── TAB: ONLINE ORDERS ────────────────────────────────────────────────────────

type SourceData = {
  label: string; icon: string; category: string;
  orders: number; gross: number; commission: number; net: number; commission_pct: number;
};

function OnlineTab() {
  const [sources,  setSources]  = useState<Record<string, SourceData>>({});
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);

  useEffect(() => {
    fetch('http://localhost:8000/api/owner/spice-garden/revenue-sources', { headers: authHeaders() })
      .then(r => r.json())
      .then(d => { setSources(d); setLoading(false); })
      .catch(() => { setError('Failed to load'); setLoading(false); });
  }, []);

  if (loading) return <div style={{ color:'#9A9A9A', textAlign:'center', padding:'48px' }}>Loading...</div>;
  if (error)   return <div style={{ color:'#EF4444', textAlign:'center', padding:'48px' }}>{error}</div>;

  const own      = Object.values(sources).filter(s => s.category === 'own');
  const platform = Object.values(sources).filter(s => s.category === 'platform');

  const totalGross      = Object.values(sources).reduce((s, r) => s + r.gross, 0);
  const totalNet        = Object.values(sources).reduce((s, r) => s + r.net, 0);
  const totalCommission = Object.values(sources).reduce((s, r) => s + r.commission, 0);
  const platformGross   = platform.reduce((s, r) => s + r.gross, 0);
  const platformOrders  = platform.reduce((s, r) => s + r.orders, 0);

  const cs: React.CSSProperties = {
    background: '#141414', border: '1px solid #2A2A2A',
    borderRadius: '14px', padding: '16px',
  };
  const label: React.CSSProperties = {
    fontSize: '9px', color: '#9A9A9A', textTransform: 'uppercase',
    letterSpacing: '0.08em', fontWeight: '700', marginBottom: '4px', display: 'block',
  };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'16px' }}>

      {/* Summary cards */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px' }}>
        {[
          { label:'Total Gross',       value:`₹${totalGross.toLocaleString('en-IN')}`,      color:'#F5F5F5' },
          { label:'Commission Paid',   value:`₹${totalCommission.toLocaleString('en-IN')}`, color:'#EF4444' },
          { label:'Net Revenue',       value:`₹${totalNet.toLocaleString('en-IN')}`,        color:'#22C55E' },
          { label:'Platform Orders',   value:platformOrders,                                 color:'#D4A017' },
        ].map(s => (
          <div key={s.label} style={{ ...cs, borderLeft:'3px solid #2A2A2A' }}>
            <span style={label}>{s.label}</span>
            <p style={{ fontSize:'22px', fontWeight:'800', color:s.color, lineHeight:1 }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Commission insight */}
      {totalCommission > 0 && (
        <div style={{ background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.25)', borderRadius:'14px', padding:'14px' }}>
          <p style={{ fontSize:'12px', color:'#EF4444', fontWeight:'700', marginBottom:'4px' }}>
            ⚠️ Commission Drain — This Month
          </p>
          <p style={{ fontSize:'13px', color:'#F5F5F5', lineHeight:'1.5' }}>
            You paid <strong style={{ color:'#EF4444' }}>₹{totalCommission.toLocaleString('en-IN')}</strong> in platform commissions on ₹{platformGross.toLocaleString('en-IN')} of platform revenue.
            That's <strong>{Math.round((totalCommission / totalGross) * 100)}%</strong> of your total gross gone to Zomato/Swiggy.
            Push customers to scan the QR directly — every direct order saves you that commission.
          </p>
        </div>
      )}

      {/* Own channels */}
      <div style={cs}>
        <SectionHeading>Direct Channels (0% Commission)</SectionHeading>
        <div style={{ display:'flex', flexDirection:'column', gap:'10px', marginTop:'12px' }}>
          {own.map(s => (
            <div key={s.label} style={{
              display:'flex', alignItems:'center', gap:'12px',
              padding:'12px', background:'#1C1C1C', borderRadius:'10px',
              border:'1px solid #2A2A2A',
            }}>
              <span style={{ fontSize:'24px', flexShrink:0 }}>{s.icon}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'6px' }}>
                  <span style={{ fontWeight:'700', color:'#F5F5F5', fontSize:'14px' }}>{s.label}</span>
                  <span style={{ fontWeight:'800', color:'#22C55E', fontSize:'15px' }}>₹{s.net.toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display:'flex', gap:'12px' }}>
                  <span style={{ fontSize:'11px', color:'#9A9A9A' }}>{s.orders} orders</span>
                  <span style={{ fontSize:'11px', color:'#22C55E' }}>100% yours</span>
                </div>
                {/* Revenue bar */}
                <div style={{ height:'4px', background:'#2A2A2A', borderRadius:'2px', marginTop:'8px' }}>
                  <div style={{ height:'100%', borderRadius:'2px', background:'#22C55E',
                    width: totalGross > 0 ? `${Math.round((s.gross/totalGross)*100)}%` : '0%' }} />
                </div>
                <span style={{ fontSize:'10px', color:'#9A9A9A' }}>
                  {totalGross > 0 ? Math.round((s.gross/totalGross)*100) : 0}% of total revenue
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Platform channels */}
      <div style={cs}>
        <SectionHeading>Online Platforms (Commission Deducted)</SectionHeading>
        <div style={{ display:'flex', flexDirection:'column', gap:'10px', marginTop:'12px' }}>
          {platform.map(s => (
            <div key={s.label} style={{
              display:'flex', alignItems:'center', gap:'12px',
              padding:'12px', background:'#1C1C1C', borderRadius:'10px',
              border:'1px solid rgba(239,68,68,0.2)',
            }}>
              <span style={{ fontSize:'24px', flexShrink:0 }}>{s.icon}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:'4px' }}>
                  <span style={{ fontWeight:'700', color:'#F5F5F5', fontSize:'14px' }}>{s.label}</span>
                  <div style={{ textAlign:'right' }}>
                    <p style={{ fontWeight:'800', color:'#22C55E', fontSize:'15px', lineHeight:1 }}>
                      ₹{s.net.toLocaleString('en-IN')}
                    </p>
                    <p style={{ fontSize:'10px', color:'#EF4444' }}>
                      -₹{s.commission.toLocaleString('en-IN')} ({s.commission_pct}%)
                    </p>
                  </div>
                </div>
                <div style={{ display:'flex', gap:'12px', marginBottom:'6px' }}>
                  <span style={{ fontSize:'11px', color:'#9A9A9A' }}>{s.orders} orders</span>
                  <span style={{ fontSize:'11px', color:'#9A9A9A' }}>Gross: ₹{s.gross.toLocaleString('en-IN')}</span>
                </div>
                {/* Split bar: net vs commission */}
                <div style={{ height:'6px', background:'#2A2A2A', borderRadius:'3px', display:'flex', overflow:'hidden' }}>
                  <div style={{ height:'100%', background:'#22C55E',
                    width: s.gross > 0 ? `${Math.round((s.net/s.gross)*100)}%` : '0%' }} />
                  <div style={{ height:'100%', background:'#EF4444', flex:1 }} />
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', marginTop:'3px' }}>
                  <span style={{ fontSize:'9px', color:'#22C55E' }}>You keep {100 - s.commission_pct}%</span>
                  <span style={{ fontSize:'9px', color:'#EF4444' }}>{s.label} takes {s.commission_pct}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom tip */}
      <div style={{ background:'rgba(212,160,23,0.08)', border:'1px solid rgba(212,160,23,0.25)', borderRadius:'14px', padding:'14px' }}>
        <p style={{ fontSize:'12px', color:'#D4A017', fontWeight:'700', marginBottom:'4px' }}>💡 Growth Tip</p>
        <p style={{ fontSize:'12px', color:'#9A9A9A', lineHeight:'1.5' }}>
          Encourage customers who order on Zomato/Swiggy to scan your QR code for dine-in.
          A ₹50 discount coupon on direct orders still saves you ₹{platform[0] ? Math.round(platform[0].gross * platform[0].commission_pct / 100 * 0.5) : 0}+ vs platform commission.
        </p>
      </div>

    </div>
  );
}

// ── TAB: SETTINGS ─────────────────────────────────────────────────────────────

function SettingsTab() {
  const [restName,      setRestName]      = useState('Spice Garden');
  const [brandColor,    setBrandColor]    = useState('#E63946');
  const [googlePlaceId, setGooglePlaceId] = useState('');
  const [ownerWa,       setOwnerWa]       = useState('');
  const [loyaltySteps,  setLoyaltySteps]  = useState(5);
  const [loyaltyReward, setLoyaltyReward] = useState('Free Starter on your 5th visit!');
  const [loyaltyOn,     setLoyaltyOn]     = useState(true);
  const [waStatus,      setWaStatus]      = useState<'disconnected'|'connected'>('disconnected');
  const [saved,         setSaved]         = useState<string|null>(null);
  const [saving,        setSaving]        = useState(false);
  const [address,       setAddress]       = useState('');

  // Load initial settings from public menu endpoint (has all restaurant fields)
  useEffect(() => {
    fetch('http://localhost:8000/api/menu/spice-garden')
      .then(r => r.json())
      .then(d => {
        if (d.name)              setRestName(d.name);
        if (d.primary_color)     setBrandColor(d.primary_color);
        if (d.google_review_url) setGooglePlaceId(d.google_review_url);
        if (d.whatsapp_number)   setOwnerWa(d.whatsapp_number ?? '');
        if (d.loyalty_threshold) setLoyaltySteps(d.loyalty_threshold);
        if (d.loyalty_reward)    setLoyaltyReward(d.loyalty_reward);
        if (d.address)           setAddress(d.address ?? '');
      }).catch(() => {});
  }, []);

  const handleSave = async (section: string) => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      if (section === 'profile') {
        payload.name = restName;
        payload.primary_color = brandColor;
        payload.google_review_url = googlePlaceId;
        payload.whatsapp_number = ownerWa;
        payload.address = address;
      } else if (section === 'loyalty') {
        payload.loyalty_threshold = loyaltySteps;
        payload.loyalty_reward = loyaltyReward;
      }
      await fetch('http://localhost:8000/api/owner/spice-garden/settings', {
        method: 'PATCH', headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      setSaved(section);
      setTimeout(() => setSaved(null), 2500);
    } catch {}
    setSaving(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

      {/* Restaurant profile */}
      <Card>
        <SectionHeading>Restaurant Profile</SectionHeading>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{
            border: '2px dashed #2A2A2A', borderRadius: '12px',
            padding: '20px', textAlign: 'center', cursor: 'pointer',
          }}>
            <p style={{ fontSize: '24px', marginBottom: '4px' }}>📷</p>
            <p style={{ fontSize: '12px', color: '#9A9A9A' }}>Tap to upload logo</p>
          </div>
          {[
            { label: 'Restaurant Name', value: restName,      onChange: setRestName,      placeholder: 'Spice Garden' },
            { label: 'Google Place ID / Review URL', value: googlePlaceId, onChange: setGooglePlaceId, placeholder: 'https://g.page/...' },
            { label: 'Your WhatsApp',   value: ownerWa,       onChange: setOwnerWa,       placeholder: '+91 98765 43210' },
            { label: 'Address',         value: address,       onChange: setAddress,       placeholder: 'Vijay Nagar, Indore' },
          ].map(f => (
            <div key={f.label}>
              <label style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase',
                letterSpacing: '0.08em', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
                {f.label}
              </label>
              <input
                type="text" value={f.value}
                onChange={e => f.onChange(e.target.value)}
                placeholder={f.placeholder}
                style={{
                  width: '100%', background: '#1C1C1C', border: '1px solid #2A2A2A',
                  borderRadius: '10px', padding: '10px 12px', color: '#F5F5F5',
                  fontSize: '13px', outline: 'none', boxSizing: 'border-box',
                }}
              />
            </div>
          ))}
          {/* Brand color swatches */}
          <div>
            <label style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase',
              letterSpacing: '0.08em', fontWeight: '700', display: 'block', marginBottom: '8px' }}>
              Brand Color
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              {['#E63946','#D4A017','#3B82F6','#22C55E','#8B5CF6','#F97316'].map(c => (
                <button key={c} onClick={() => setBrandColor(c)} style={{
                  width: '28px', height: '28px', borderRadius: '50%', background: c,
                  border: brandColor === c ? '3px solid #F5F5F5' : '2px solid transparent',
                  cursor: 'pointer', transition: 'border 0.2s', flexShrink: 0,
                }} />
              ))}
              <input type="color" value={brandColor} onChange={e => setBrandColor(e.target.value)}
                style={{ width: '28px', height: '28px', borderRadius: '50%', border: 'none',
                  cursor: 'pointer', background: 'none' }} />
            </div>
          </div>
          <button onClick={() => handleSave('profile')} disabled={saving} style={{
            width: '100%', background: saved === 'profile' ? '#22C55E' : '#E63946',
            color: '#fff', fontWeight: '700', fontSize: '13px',
            padding: '12px', borderRadius: '12px', border: 'none', cursor: 'pointer',
            transition: 'background 0.3s', opacity: saving ? 0.6 : 1,
          }}>
            {saved === 'profile' ? '✓ Saved!' : saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </Card>

      {/* Loyalty program */}
      <Card>
        <SectionHeading>Loyalty Program</SectionHeading>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#F5F5F5', fontWeight: '500' }}>Loyalty enabled</span>
            <Toggle on={loyaltyOn} onChange={setLoyaltyOn} />
          </div>
          <div>
            <label style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase',
              letterSpacing: '0.08em', fontWeight: '700', display: 'block', marginBottom: '8px' }}>
              Visits to earn reward: {loyaltySteps}
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button onClick={() => setLoyaltySteps(v => Math.max(2, v-1))} style={{
                width: '32px', height: '32px', borderRadius: '8px',
                background: '#1C1C1C', border: '1px solid #2A2A2A',
                color: '#F5F5F5', fontSize: '18px', cursor: 'pointer',
              }}>−</button>
              <div style={{ display: 'flex', gap: '5px', flex: 1, justifyContent: 'center' }}>
                {Array.from({ length: loyaltySteps }).map((_, i) => (
                  <div key={i} style={{
                    width: '20px', height: '20px', borderRadius: '50%',
                    background: i < 3 ? '#E63946' : '#2A2A2A',
                    boxShadow: i < 3 ? '0 0 6px rgba(230,57,70,0.4)' : 'none',
                  }} />
                ))}
              </div>
              <button onClick={() => setLoyaltySteps(v => Math.min(10, v+1))} style={{
                width: '32px', height: '32px', borderRadius: '8px',
                background: '#1C1C1C', border: '1px solid #2A2A2A',
                color: '#F5F5F5', fontSize: '18px', cursor: 'pointer',
              }}>+</button>
            </div>
          </div>
          <div>
            <label style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase',
              letterSpacing: '0.08em', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
              Reward description
            </label>
            <input
              type="text" value={loyaltyReward}
              onChange={e => setLoyaltyReward(e.target.value)}
              style={{
                width: '100%', background: '#1C1C1C', border: '1px solid #2A2A2A',
                borderRadius: '10px', padding: '10px 12px', color: '#F5F5F5',
                fontSize: '13px', outline: 'none', boxSizing: 'border-box',
              }}
            />
          </div>
          <button onClick={() => handleSave('loyalty')} disabled={saving} style={{
            width: '100%', background: saved === 'loyalty' ? '#22C55E' : '#E63946',
            color: '#fff', fontWeight: '700', fontSize: '13px',
            padding: '12px', borderRadius: '12px', border: 'none', cursor: 'pointer',
            transition: 'background 0.3s', opacity: saving ? 0.6 : 1,
          }}>
            {saved === 'loyalty' ? '✓ Saved!' : saving ? 'Saving...' : 'Save Loyalty Settings'}
          </button>
        </div>
      </Card>

      {/* WhatsApp API status */}
      <Card>
        <SectionHeading>WhatsApp API Status</SectionHeading>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '10px',
            background: '#1C1C1C', border: `1px solid ${waStatus === 'connected' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
            borderRadius: '10px', padding: '10px 12px',
          }}>
            <span style={{
              width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0,
              background: waStatus === 'connected' ? '#22C55E' : '#EF4444',
              boxShadow: waStatus === 'connected' ? '0 0 8px rgba(34,197,94,0.5)' : 'none',
            }} />
            <span style={{
              fontSize: '13px', fontWeight: '600',
              color: waStatus === 'connected' ? '#22C55E' : '#EF4444',
            }}>
              {waStatus === 'connected' ? 'Connected' : 'Not Connected'}
            </span>
          </div>
          <div>
            <label style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase',
              letterSpacing: '0.08em', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
              BSP Provider
            </label>
            <select style={{
              width: '100%', background: '#1C1C1C', border: '1px solid #2A2A2A',
              borderRadius: '10px', padding: '10px 12px', color: '#F5F5F5',
              fontSize: '13px', outline: 'none', boxSizing: 'border-box',
            }}>
              <option>Interakt</option>
              <option>AiSensy</option>
              <option>Wati</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: '10px', color: '#9A9A9A', textTransform: 'uppercase',
              letterSpacing: '0.08em', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
              API Key
            </label>
            <input type="password" placeholder="••••••••••••••••••••"
              style={{
                width: '100%', background: '#1C1C1C', border: '1px solid #2A2A2A',
                borderRadius: '10px', padding: '10px 12px', color: '#F5F5F5',
                fontSize: '13px', outline: 'none', boxSizing: 'border-box',
              }}
            />
          </div>
          <div style={{
            background: 'rgba(212,160,23,0.06)', border: '1px solid rgba(212,160,23,0.2)',
            borderRadius: '10px', padding: '10px 12px',
          }}>
            <p style={{ fontSize: '11px', color: '#D4A017', lineHeight: '1.5' }}>
              Required for order confirmations and broadcast campaigns (Phase 2).
              WhatsApp API approval takes 2–4 weeks via Meta Business.
            </p>
          </div>
          <button onClick={() => setWaStatus(v => v === 'connected' ? 'disconnected' : 'connected')}
            style={{
              width: '100%', background: '#1C1C1C', color: '#F5F5F5',
              fontWeight: '700', fontSize: '13px',
              padding: '12px', borderRadius: '12px',
              border: '1px solid #2A2A2A', cursor: 'pointer',
            }}>
            Test Connection
          </button>
        </div>
      </Card>

      {/* Danger zone */}
      <div style={{
        background: 'rgba(239,68,68,0.04)', border: '1px solid rgba(239,68,68,0.25)',
        borderRadius: '16px', padding: '16px',
      }}>
        <SectionHeading>Danger Zone</SectionHeading>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[
            { label: 'Export All Customer Data (CSV)', icon: '📥' },
            { label: 'Reset Demo Data',                icon: '🔄' },
          ].map(btn => (
            <button key={btn.label} style={{
              width: '100%', background: 'transparent',
              border: '1px solid rgba(239,68,68,0.3)',
              color: '#EF4444', fontWeight: '600', fontSize: '13px',
              padding: '12px', borderRadius: '10px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '8px',
              justifyContent: 'center',
            }}>
              <span>{btn.icon}</span>
              {btn.label}
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}

// ── Main Owner Dashboard ───────────────────────────────────────────────────────

function OwnerDashboard() {
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');

  const TABS: { key: OwnerTab; label: string; icon: string }[] = [
    { key: 'overview',   label: 'Overview',   icon: '📊' },
    { key: 'orders',     label: 'Orders',     icon: '📋' },
    { key: 'online',     label: 'Online',     icon: '🌐' },
    { key: 'customers',  label: 'Customers',  icon: '👥' },
    { key: 'reviews',    label: 'Reviews',    icon: '⭐' },
    { key: 'menu',       label: 'Menu',       icon: '🍽️' },
    { key: 'offers',     label: 'Offers',     icon: '🎁' },
    { key: 'settings',   label: 'Settings',   icon: '⚙️' },
  ];

  return (
    <>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Inter', -apple-system, sans-serif; }
        input::placeholder { color: #9A9A9A; }
        textarea::placeholder { color: #9A9A9A; }
        select option { background: #1C1C1C; color: #F5F5F5; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #0A0A0A; }
        ::-webkit-scrollbar-thumb { background: #2A2A2A; border-radius: 10px; }
      `}</style>

      <div style={{ minHeight: '100vh', background: '#0A0A0A', fontFamily: 'Inter, -apple-system, sans-serif' }}>

        {/* Sticky glass header */}
        <header style={{
          position: 'sticky', top: 0, zIndex: 40, width: '100%',
          background: 'rgba(17,17,17,0.88)',
          backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
          borderBottom: '1px solid #2A2A2A',
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 16px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '50%',
                background: 'linear-gradient(135deg, #E63946, #D4A017)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: '800', color: '#fff', fontSize: '14px', flexShrink: 0,
              }}>SG</div>
              <div>
                <h1 style={{ fontWeight: '700', fontSize: '15px', color: '#F5F5F5', lineHeight: 1.2 }}>
                  Spice Garden
                </h1>
                <p style={{ fontSize: '10px', color: '#9A9A9A' }}>Owner Dashboard · Indore</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                background: '#1C1C1C', border: '1px solid rgba(212,160,23,0.3)',
                borderRadius: '999px', padding: '5px 12px',
                fontSize: '11px', color: '#F5F5F5', fontWeight: '600',
                display: 'flex', alignItems: 'center', gap: '5px',
              }}>
                📅 Today, {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </div>
              <div style={{ position: 'relative' }}>
                <button style={{
                  background: '#1C1C1C', border: '1px solid #2A2A2A',
                  borderRadius: '8px', padding: '7px 9px',
                  cursor: 'pointer', fontSize: '16px',
                }}>🔔</button>
                <span style={{
                  position: 'absolute', top: '4px', right: '4px',
                  width: '7px', height: '7px', background: '#E63946',
                  borderRadius: '50%',
                }} />
              </div>
            </div>
          </div>

          {/* Tab bar */}
          <div style={{ display: 'flex', borderTop: '1px solid #2A2A2A', overflowX: 'auto' }}>
            {TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                style={{
                  flex: 1, minWidth: '56px', padding: '10px 6px',
                  fontSize: '10px', fontWeight: '600',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  color: activeTab === tab.key ? '#E63946' : '#9A9A9A',
                  borderBottom: `2px solid ${activeTab === tab.key ? '#E63946' : 'transparent'}`,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                  transition: 'color 0.2s, border-color 0.2s', whiteSpace: 'nowrap',
                }}
              >
                <span style={{ fontSize: '14px' }}>{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        {/* Tab content */}
        <div style={{ padding: '16px', paddingBottom: '40px', maxWidth: '680px', margin: '0 auto' }}>
          {activeTab === 'overview'   && <OverviewTab />}
          {activeTab === 'orders'     && <OrdersTab />}
          {activeTab === 'online'     && <OnlineTab />}
          {activeTab === 'customers'  && <CustomersTab />}
          {activeTab === 'reviews'    && <ReviewsTab />}
          {activeTab === 'menu'       && <MenuTab />}
          {activeTab === 'offers'     && <OffersTab />}
          {activeTab === 'settings'   && <SettingsTab />}
        </div>

      </div>
    </>
  );
}

export default function OwnerPage() {
  return (
    <LoginGate requiredRole="owner">
      <OwnerDashboard />
    </LoginGate>
  );
}
