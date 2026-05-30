'use client';

import { useState, useEffect } from 'react';
import { CartState, CartItem } from '@/lib/types';

interface PastOrder {
  id:          number;
  items:       { name: string; qty: number; price: number }[];
  total:       number;
  status:      string;
  tableNumber: string;
  time:        string;
}

interface OrdersTabProps {
  currentCart:   CartState;
  placedOrders:  PastOrder[];
  onReorderCart: (items: CartState) => void;
  onOpenCart:    () => void;
}

// ── Status timeline config ────────────────────────────────────────────────────
const STEPS = [
  { key: 'pending',   label: 'Order\nReceived',  icon: '📥' },
  { key: 'confirmed', label: 'Confirmed',         icon: '✅' },
  { key: 'preparing', label: 'Being\nPrepared',   icon: '👨‍🍳' },
  { key: 'ready',     label: 'Ready!',             icon: '🎉' },
];

const STATUS_ORDER = ['pending', 'confirmed', 'preparing', 'ready', 'completed'];

function getStepIndex(status: string) {
  return STATUS_ORDER.indexOf(status);
}

const STATUS_CHIP: Record<string, { bg: string; text: string; label: string }> = {
  pending:   { bg: 'bg-yellow-500/15', text: 'text-yellow-400',  label: 'Pending'    },
  confirmed: { bg: 'bg-blue-500/15',   text: 'text-blue-400',    label: 'Confirmed'  },
  preparing: { bg: 'bg-orange-500/15', text: 'text-orange-400',  label: 'Preparing'  },
  ready:     { bg: 'bg-success/15',    text: 'text-success',     label: 'Ready! 🎉'  },
  completed: { bg: 'bg-muted',         text: 'text-muted-foreground', label: 'Done' },
};

// ── Status Timeline component ─────────────────────────────────────────────────
function StatusTimeline({ status }: { status: string }) {
  const currentIdx = getStepIndex(status);
  const isCompleted = status === 'completed';

  return (
    <div className="py-4">
      <div className="relative flex items-start justify-between">
        {/* Connector lines */}
        {STEPS.map((_, i) =>
          i < STEPS.length - 1 ? (
            <div
              key={`line-${i}`}
              className={`absolute top-4 h-[2px] transition-all duration-500 ${
                i < currentIdx || isCompleted ? 'bg-success' : 'bg-border'
              }`}
              style={{
                left:  `calc(${(i + 0.5) * 25}% + 16px)`,
                width: `calc(25% - 32px)`,
              }}
            />
          ) : null
        )}

        {/* Steps */}
        {STEPS.map((step, i) => {
          const isDone    = isCompleted || i < currentIdx;
          const isCurrent = !isCompleted && i === currentIdx;
          return (
            <div key={step.key} className="flex flex-col items-center flex-1 z-10">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center
                  text-xs font-bold transition-all duration-500 ${
                    isDone    ? 'bg-success text-white'
                  : isCurrent ? 'bg-primary text-white animate-pulse-glow'
                  : 'bg-border text-muted-foreground'
                }`}
              >
                {isDone ? '✓' : i + 1}
              </div>
              <p
                className={`text-[9px] text-center mt-1.5 leading-tight
                  whitespace-pre-line max-w-[52px] ${
                    isCurrent ? 'text-foreground font-bold' : 'text-muted-foreground'
                  }`}
              >
                {step.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Current status message */}
      {!isCompleted && (
        <p className={`text-[11px] text-center mt-3 font-medium ${
          status === 'ready' ? 'text-success' :
          status === 'preparing' ? 'text-orange-400' :
          status === 'confirmed' ? 'text-blue-400' : 'text-yellow-400'
        }`}>
          {status === 'pending'   && '⏳ Waiting for kitchen to confirm...'}
          {status === 'confirmed' && '✅ Kitchen confirmed your order!'}
          {status === 'preparing' && '👨‍🍳 Your food is being prepared...'}
          {status === 'ready'     && '🎉 Your order is ready! Waiter is on the way.'}
        </p>
      )}
      {isCompleted && (
        <p className="text-[11px] text-center mt-3 text-muted-foreground">
          ✅ Order completed. Enjoy your meal!
        </p>
      )}
    </div>
  );
}

// Offers are shown on the menu page — not duplicated here

// ── Expandable Order Card ─────────────────────────────────────────────────────
function OrderCard({ order }: { order: PastOrder }) {
  const [expanded, setExpanded] = useState(false);
  const chip = STATUS_CHIP[order.status] || STATUS_CHIP.pending;
  const isActive = ['pending', 'confirmed', 'preparing', 'ready'].includes(order.status);

  // Auto-expand active orders
  useEffect(() => {
    if (isActive) setExpanded(true);
  }, [isActive]);

  return (
    <div
      className={`bg-surface rounded-xl border transition-all duration-200 overflow-hidden ${
        isActive
          ? 'border-primary/40 shadow-[0_0_0_1px_rgba(230,57,70,0.15)]'
          : 'border-border'
      }`}
    >
      {/* Card header — always visible, tap to expand */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full text-left p-4"
      >
        <div className="flex justify-between items-start">
          <div className="flex-1 min-w-0 pr-3">
            <div className="flex items-center gap-2 mb-0.5">
              <p className="text-foreground font-semibold text-[14px]">
                Order #{order.id}
              </p>
              {isActive && (
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse flex-shrink-0" />
              )}
            </div>
            <p className="text-muted-foreground text-[11px]">
              Table {order.tableNumber} · {order.time}
            </p>
            {/* Item summary — single line */}
            <p className="text-muted-foreground text-[11px] mt-1 truncate">
              {order.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 flex-shrink-0">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${chip.bg} ${chip.text}`}>
              {chip.label}
            </span>
            <p className="text-accent font-bold text-[14px]">₹{order.total}</p>
          </div>
        </div>

        {/* Expand indicator */}
        <div className="flex items-center justify-center mt-2 gap-1">
          <div className="h-[1px] flex-1 bg-border" />
          <span className={`text-muted-foreground text-[10px] px-2 transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}>
            ▾
          </span>
          <div className="h-[1px] flex-1 bg-border" />
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-border/50 animate-fade-in">

          {/* Full item list */}
          <div className="pt-3 mb-3 space-y-1.5">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-2">
              Items Ordered
            </p>
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between text-[12px]">
                <span className="text-foreground">{item.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground">×{item.qty}</span>
                  <span className="text-foreground font-medium">
                    ₹{item.price * item.qty}
                  </span>
                </div>
              </div>
            ))}
            <div className="flex justify-between text-[13px] font-bold pt-2 border-t border-border">
              <span className="text-foreground">Total</span>
              <span className="text-accent">₹{order.total}</span>
            </div>
          </div>

          {/* Status timeline */}
          <div className="border-t border-border pt-1">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium pt-3 mb-0">
              Order Status
            </p>
            <StatusTimeline status={order.status} />
          </div>

          {/* Active offers */}
          <div className="border-t border-border pt-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-1">
              Check the menu for current offers
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main OrdersTab ────────────────────────────────────────────────────────────
export function OrdersTab({ currentCart, placedOrders, onOpenCart }: OrdersTabProps) {
  const [showAll, setShowAll] = useState(false);

  const cartItems = Object.values(currentCart);
  const cartTotal = cartItems.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0);
  const hasCart   = cartCount > 0;

  // Today's orders = placed today
  const today = new Date().toDateString();
  const todayOrders = placedOrders.filter(o => {
    try { return new Date(o.time).toDateString() === today; } catch { return true; }
  });
  const displayOrders = showAll ? placedOrders : (todayOrders.length > 0 ? todayOrders : placedOrders.slice(0, 5));

  return (
    <div className="min-h-screen bg-background pb-24 pt-4">

      {/* ── Active cart summary ─────────────────────────────── */}
      {hasCart && (
        <div className="mx-4 mb-4">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2">
            Current Order
          </p>
          <div className="bg-surface border border-primary/30 rounded-xl p-4">
            <div className="flex justify-between items-start mb-3">
              <div>
                <p className="text-foreground font-semibold text-[14px]">
                  {cartCount} item{cartCount > 1 ? 's' : ''} in cart
                </p>
                <p className="text-muted-foreground text-[11px] mt-0.5">Not yet placed</p>
              </div>
              <p className="text-accent font-bold text-[16px]">₹{cartTotal}</p>
            </div>
            <div className="space-y-1 mb-3">
              {cartItems.slice(0, 3).map((ci, i) => (
                <div key={i} className="flex justify-between text-[12px]">
                  <span className="text-foreground">
                    {ci.item.name}
                    {ci.variantSelection?.portion && (
                      <span className="text-muted-foreground"> · {ci.variantSelection.portion.name}</span>
                    )}
                  </span>
                  <span className="text-muted-foreground">×{ci.qty}</span>
                </div>
              ))}
              {cartItems.length > 3 && (
                <p className="text-[11px] text-muted-foreground">+{cartItems.length - 3} more</p>
              )}
            </div>
            <button onClick={onOpenCart} className="w-full py-3 bg-primary text-white font-bold text-[13px] rounded-xl">
              Review & Place Order →
            </button>
          </div>
        </div>
      )}

      {/* ── Order history ───────────────────────────────────── */}
      <div className="mx-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">
            {showAll ? 'All Orders' : "Today's Orders"}
            {placedOrders.length > 0 && (
              <span className="ml-2 text-accent font-bold">{displayOrders.length}</span>
            )}
          </p>
          {placedOrders.length > 0 && (
            <button
              onClick={() => setShowAll(s => !s)}
              className="text-[11px] text-accent font-medium"
            >
              {showAll ? 'Show Today' : 'All Orders →'}
            </button>
          )}
        </div>

        {displayOrders.length === 0 ? (
          <div className="bg-surface rounded-xl p-8 text-center border border-border">
            <p className="text-3xl mb-3">📋</p>
            <p className="text-foreground font-medium text-sm">No orders today</p>
            <p className="text-muted-foreground text-xs mt-1">Place an order to see it here</p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayOrders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
