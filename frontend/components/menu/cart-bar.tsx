'use client';

import { useState, useEffect } from 'react';
import { CartState } from '@/lib/types';

interface CartBarProps {
  cart: CartState;
  onOpen: () => void;
}

export function CartBar({ cart, onOpen }: CartBarProps) {
  const itemCount = Object.values(cart).reduce((s, i) => s + i.qty, 0);
  const total     = Object.values(cart).reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Small delay so the initial slide-up feels intentional
    const t = setTimeout(() => setVisible(itemCount > 0), 50);
    return () => clearTimeout(t);
  }, [itemCount]);

  return (
    <div
      onClick={onOpen}
      className={`fixed bottom-0 left-0 right-0 bg-primary px-5 py-3.5
        flex items-center justify-between cursor-pointer z-30
        transition-transform duration-300 ease-in-out
        ${visible ? 'translate-y-0' : 'translate-y-full'}`}
    >
      <div>
        <p className="text-white font-bold text-[13px]">
          {itemCount} item{itemCount > 1 ? 's' : ''} added
        </p>
        <p className="text-white/80 text-[10px]">Tap to review order</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-white font-bold text-[15px]">₹{total}</span>
        <span className="text-white text-lg">→</span>
      </div>
    </div>
  );
}
