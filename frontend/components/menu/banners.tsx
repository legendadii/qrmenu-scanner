'use client';

import { useState, useEffect } from 'react';
import { SpecialOffer } from '@/lib/types';

// ── Special Offers Carousel ───────────────────────────────────────────────────
interface SpecialOffersBannerProps {
  offers: SpecialOffer[];
}

export function SpecialOffersBanner({ offers }: SpecialOffersBannerProps) {
  const active = offers.filter((o) => o.is_active !== false);
  const [open, setOpen] = useState(false);

  if (active.length === 0) return null;

  const first = active[0];

  return (
    <div className="mx-4 mt-3">
      {/* Header row — always visible, click to expand */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full rounded-xl p-3 flex items-center gap-3 text-left"
        style={{ background: 'rgba(212,160,23,0.08)', border: `1px solid ${first.color}40` }}
      >
        <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: first.color }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: first.color, color: '#0A0A0A' }}>
              {active.length > 1 ? `${active.length} OFFERS` : first.label}
            </span>
          </div>
          <p className="text-[13px] font-semibold text-foreground leading-snug">
            {active.length > 1 ? `${first.title} & ${active.length - 1} more` : first.title}
          </p>
        </div>
        <span className="text-muted-foreground text-sm flex-shrink-0 transition-transform duration-200"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}>▾</span>
      </button>

      {/* Expanded list */}
      {open && (
        <div className="mt-1 space-y-1">
          {active.map(offer => (
            <div key={offer.id} className="rounded-xl p-3 flex items-center gap-3"
              style={{ background: 'rgba(212,160,23,0.05)', border: `1px solid ${offer.color}30` }}>
              <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: offer.color }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: offer.color, color: '#0A0A0A' }}>
                    {offer.label}
                  </span>
                  {offer.subtitle && <span className="text-[10px] text-muted-foreground truncate">{offer.subtitle}</span>}
                </div>
                <p className="text-[12px] font-semibold text-foreground">{offer.title}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Chef's Pick ───────────────────────────────────────────────────────────────
interface ChefPickProps {
  text: string;
}

export function ChefPick({ text }: ChefPickProps) {
  return (
    <div className="mx-4 mt-3">
      <div className="bg-muted border border-accent/40 rounded-xl p-3 flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0">
          <span className="text-xl">👨‍🍳</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-accent text-[10px] font-bold uppercase tracking-wide mb-0.5">
            Chef&apos;s Pick Today
          </p>
          <p className="text-foreground text-[13px] leading-snug">{text}</p>
        </div>
      </div>
    </div>
  );
}

// ── Welcome Back Banner ───────────────────────────────────────────────────────
interface WelcomeBackBannerProps {
  lastOrderItems: string[];
  onReorder:      () => void;
}

export function WelcomeBackBanner({ lastOrderItems, onReorder }: WelcomeBackBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="mx-4 mt-3 animate-fade-in">
      <div className="bg-muted border-l-[3px] border-accent rounded-xl p-3 pl-4 relative">
        {/* Dismiss button */}
        <button
          onClick={() => setDismissed(true)}
          className="absolute top-2.5 right-3 text-muted-foreground text-sm leading-none"
        >
          ×
        </button>
        <p className="text-accent text-[13px] font-bold pr-4">Welcome back! 👋</p>
        <p className="text-muted-foreground text-[11px] mt-0.5">Your last order:</p>
        <p className="text-foreground text-[12px] mt-0.5">{lastOrderItems.join(', ')}</p>
        <button
          onClick={onReorder}
          className="mt-2 px-3 py-1.5 bg-primary text-white text-[11px] font-semibold rounded-md active:opacity-80 transition-opacity"
        >
          Reorder this →
        </button>
      </div>
    </div>
  );
}
