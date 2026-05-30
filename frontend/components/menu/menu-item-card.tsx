'use client';

import Image from 'next/image';
import { MenuItem, CartItem } from '@/lib/types';
import { CATEGORY_EMOJI } from '@/lib/data';

interface MenuItemCardProps {
  item: MenuItem;
  categoryName: string;
  cartItem?: CartItem;
  onAdd: () => void;
  onCustomize: () => void;
  onQuantityChange: (qty: number) => void;
}

export function MenuItemCard({
  item,
  categoryName,
  cartItem,
  onAdd,
  onCustomize,
  onQuantityChange,
}: MenuItemCardProps) {
  const hasVariants = item.variants !== null;
  const isInCart = cartItem && cartItem.qty > 0;
  const emoji = CATEGORY_EMOJI[categoryName] || '🍽️';

  return (
    <div
      className={`bg-surface border border-border rounded-xl p-3 flex gap-3 ${
        !item.is_available ? 'opacity-40 pointer-events-none' : ''
      }`}
    >
      {/* Image */}
      <div className="relative w-[72px] h-[72px] flex-shrink-0 rounded-lg overflow-hidden bg-border">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl">
            {emoji}
          </div>
        )}
        {!item.is_available && (
          <div className="absolute inset-0 bg-background/80 flex items-end justify-center pb-1">
            <span className="text-[9px] text-muted-foreground">Sold Out</span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Badges */}
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          {/* Veg/Non-veg indicator */}
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              item.is_veg ? 'bg-veg' : 'bg-nonveg'
            }`}
          />
          
          {item.is_jain && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-veg/20 text-veg">
              🌿 Jain
            </span>
          )}
          
          {item.is_halal && !item.is_veg && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-teal-500/20 text-teal-400">
              ☪ Halal
            </span>
          )}
          
          {item.is_bestseller && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-accent/15 text-accent">
              ★ Best
            </span>
          )}
          
          {item.orders_today >= 5 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
              🔥 {item.orders_today} orders today
            </span>
          )}
        </div>

        {/* Name */}
        <h3 className="font-semibold text-sm text-foreground truncate">{item.name}</h3>

        {/* Description */}
        {item.description && (
          <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
            {item.description}
          </p>
        )}

        {/* Prep time */}
        {item.prep_time_mins && (
          <p className="text-[10px] text-muted-foreground mt-1">
            ⏱ ~{item.prep_time_mins} min
          </p>
        )}

        {/* Price + Action */}
        <div className="flex items-center justify-between mt-auto pt-2">
          <span className="font-bold text-sm text-foreground">₹{item.price}</span>

          {hasVariants ? (
            <button
              onClick={onCustomize}
              className="px-3 py-1.5 bg-muted border border-primary text-primary text-[11px] font-bold rounded-md"
            >
              CUSTOMISE +
            </button>
          ) : isInCart ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onQuantityChange(cartItem!.qty - 1)}
                className="w-7 h-7 flex items-center justify-center bg-primary text-white rounded-md font-bold"
              >
                −
              </button>
              <span className="text-sm font-semibold text-foreground w-5 text-center">
                {cartItem!.qty}
              </span>
              <button
                onClick={() => onQuantityChange(cartItem!.qty + 1)}
                className="w-7 h-7 flex items-center justify-center bg-primary text-white rounded-md font-bold"
              >
                +
              </button>
            </div>
          ) : (
            <button
              onClick={onAdd}
              className="px-4 py-1.5 bg-primary text-white text-xs font-bold rounded-md"
            >
              ADD
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
