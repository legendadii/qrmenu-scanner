'use client';

import { useState } from 'react';
import { CartState, CartItem } from '@/lib/types';

interface CartDrawerProps {
  cart:             CartState;
  isOpen:           boolean;
  onClose:          () => void;
  onQuantityChange: (key: string, qty: number) => void;
  onPlaceOrder:     (tableNumber: string, whatsappNumber: string) => void;
}

export function CartDrawer({ cart, isOpen, onClose, onQuantityChange, onPlaceOrder }: CartDrawerProps) {
  const [tableNumber,   setTableNumber]   = useState('');
  const [whatsapp,      setWhatsapp]      = useState('');
  const [isLoading,     setIsLoading]     = useState(false);
  const [error,         setError]         = useState('');

  const items    = Object.entries(cart).filter(([, i]) => i.qty > 0);
  const itemCount = items.reduce((s, [, i]) => s + i.qty, 0);
  const subtotal  = items.reduce((s, [, i]) => s + i.unitPrice * i.qty, 0);
  const tax       = Math.round(subtotal * 0.05);
  const total     = subtotal + tax;

  const handlePlaceOrder = async () => {
    if (!tableNumber.trim()) { setError('Please enter your table number'); return; }
    setError('');
    setIsLoading(true);
    await new Promise((r) => setTimeout(r, 800));
    onPlaceOrder(tableNumber, whatsapp);
    setIsLoading(false);
  };

  const getVariantSummary = (item: CartItem): string => {
    const parts: string[] = [];
    if (item.variantSelection?.portion) parts.push(item.variantSelection.portion.name);
    if (item.variantSelection?.spice)   parts.push(item.variantSelection.spice.name);
    if (item.variantSelection?.addons?.length)
      parts.push(item.variantSelection.addons.map((a) => a.name).join(', '));
    return parts.join(' · ');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col animate-slide-up">

      {/* Header */}
      <div className="flex items-center gap-4 px-4 py-4 border-b border-border flex-shrink-0">
        <button onClick={onClose} className="text-foreground text-xl w-8 h-8 flex items-center justify-center">
          ←
        </button>
        <div>
          <h2 className="font-bold text-[17px] text-foreground">Your Order</h2>
          <p className="text-muted-foreground text-xs">{itemCount} item{itemCount !== 1 ? 's' : ''}</p>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-4">

        {/* Items */}
        <div className="space-y-1 mb-4">
          {items.map(([key, item]) => (
            <div key={key} className="py-3 border-b border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {/* Qty controls */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => onQuantityChange(key, item.qty - 1)}
                      className="w-7 h-7 flex items-center justify-center bg-primary text-white rounded-md font-bold text-sm"
                    >−</button>
                    <span className="text-sm font-semibold text-foreground w-4 text-center">
                      {item.qty}
                    </span>
                    <button
                      onClick={() => onQuantityChange(key, item.qty + 1)}
                      className="w-7 h-7 flex items-center justify-center bg-primary text-white rounded-md font-bold text-sm"
                    >+</button>
                  </div>
                  {/* Name + variants */}
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-foreground truncate">
                      {item.item.name}
                    </p>
                    {getVariantSummary(item) && (
                      <p className="text-[10px] text-muted-foreground">
                        {getVariantSummary(item)}
                      </p>
                    )}
                    {/* Special instructions */}
                    {item.variantSelection?.special_instructions && (
                      <div className="mt-1 flex items-start gap-1">
                        <span className="text-[10px]">✏️</span>
                        <p className="text-[10px] text-accent italic leading-relaxed">
                          &ldquo;{item.variantSelection.special_instructions}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                <span className="font-semibold text-sm text-foreground flex-shrink-0 ml-2">
                  ₹{item.unitPrice * item.qty}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="border-t border-border pt-4 space-y-2 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="text-foreground">₹{subtotal}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Taxes (5%)</span>
            <span className="text-foreground">₹{tax}</span>
          </div>
          <div className="flex justify-between text-base font-bold pt-1 border-t border-border">
            <span className="text-foreground">Total</span>
            <span className="text-accent text-lg">₹{total}</span>
          </div>
        </div>

        {/* Form */}
        <div>
          <h3 className="text-accent font-bold text-sm mb-4">Almost there...</h3>

          {/* Table number */}
          <div className="mb-4">
            <label className="text-muted-foreground text-xs mb-1.5 block font-medium">
              Table Number *
            </label>
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="e.g. T5"
              className="w-full bg-muted border border-border rounded-[10px] py-3 px-4
                text-foreground placeholder:text-muted-foreground text-sm
                focus:outline-none focus:border-primary transition-colors"
            />
          </div>

          {/* WhatsApp */}
          <div className="mb-4">
            <label className="text-muted-foreground text-xs mb-1.5 block font-medium">
              WhatsApp Number{' '}
              <span className="text-muted-foreground/60 font-normal">(optional)</span>
            </label>
            <p className="text-[10px] text-muted-foreground mb-1.5">
              Get order updates + exclusive offers on WhatsApp
            </p>
            <input
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full bg-muted border border-border rounded-[10px] py-3 px-4
                text-foreground placeholder:text-muted-foreground text-sm
                focus:outline-none focus:border-primary transition-colors"
            />
          </div>

          {error && <p className="text-destructive text-sm mb-4">{error}</p>}
        </div>
      </div>

      {/* Sticky place order button */}
      <div className="p-4 border-t border-border flex-shrink-0">
        <button
          onClick={handlePlaceOrder}
          disabled={isLoading}
          className="w-full py-4 bg-primary text-white font-bold text-base rounded-xl
            disabled:opacity-50 transition-all flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            'PLACE ORDER'
          )}
        </button>
      </div>
    </div>
  );
}
