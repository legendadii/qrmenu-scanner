'use client';

import { useState } from 'react';

interface AccountTabProps {
  restaurantName:   string;
  loyaltyThreshold: number;
  loyaltyReward:    string;
  visitCount:       number;
}

export function AccountTab({
  restaurantName, loyaltyThreshold, loyaltyReward, visitCount,
}: AccountTabProps) {
  const [whatsapp, setWhatsapp]   = useState('');
  const [saved,    setSaved]      = useState(false);
  const progress = Math.min((visitCount / loyaltyThreshold) * 100, 100);

  const handleSave = () => {
    if (whatsapp.length >= 10) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-24 pt-4">

      {/* ── Profile card ──────────────────────────────────── */}
      <div className="mx-4 mb-4">
        <div className="bg-surface rounded-xl p-4 flex items-center gap-4 border border-border">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary to-accent
            flex items-center justify-center flex-shrink-0">
            <span className="text-white text-2xl font-bold">
              {whatsapp ? whatsapp.slice(-2) : '?'}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-foreground font-semibold text-[15px]">
              {whatsapp ? `+91 ${whatsapp}` : 'Guest User'}
            </p>
            <p className="text-muted-foreground text-[11px] mt-0.5">
              Dining at {restaurantName}
            </p>
          </div>
        </div>
      </div>

      {/* ── Loyalty card ──────────────────────────────────── */}
      <div className="mx-4 mb-4">
        <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2">
          Loyalty Rewards
        </p>
        <div className="bg-surface rounded-xl p-4 border border-border">
          <div className="flex justify-between items-center mb-2">
            <p className="text-foreground font-semibold text-[14px]">
              {visitCount >= loyaltyThreshold ? '🎉 Reward Unlocked!' : 'Keep visiting!'}
            </p>
            <span className="text-muted-foreground text-[12px]">
              {visitCount}/{loyaltyThreshold} visits
            </span>
          </div>

          {/* Progress bar with stamp dots */}
          <div className="relative mb-3">
            <div className="h-2 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
            {/* Stamp dots */}
            <div className="flex justify-between mt-2">
              {Array.from({ length: loyaltyThreshold }).map((_, i) => (
                <div
                  key={i}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center
                    text-[10px] font-bold transition-all ${
                      i < visitCount
                        ? 'bg-primary border-primary text-white'
                        : 'bg-muted border-border text-muted-foreground'
                    }`}
                >
                  {i < visitCount ? '✓' : i + 1}
                </div>
              ))}
            </div>
          </div>

          {visitCount >= loyaltyThreshold ? (
            <div className="bg-accent/10 border border-accent/30 rounded-lg p-3 text-center">
              <p className="text-accent font-bold text-[14px]">🎁 {loyaltyReward}</p>
              <p className="text-muted-foreground text-[10px] mt-1">
                Show this to your waiter to redeem
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-[12px]">
              {loyaltyThreshold - visitCount} more visit{loyaltyThreshold - visitCount > 1 ? 's' : ''} to earn:{' '}
              <span className="text-accent font-medium">{loyaltyReward}</span>
            </p>
          )}
        </div>
      </div>

      {/* ── WhatsApp number ───────────────────────────────── */}
      <div className="mx-4 mb-4">
        <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2">
          Your WhatsApp
        </p>
        <div className="bg-surface rounded-xl p-4 border border-border">
          <p className="text-muted-foreground text-[12px] mb-3 leading-relaxed">
            Save your number to get order updates, exclusive offers, and track your loyalty rewards.
          </p>
          <div className="flex gap-2">
            <div className="flex items-center bg-muted border border-border rounded-xl px-3 py-3
              text-foreground text-[13px] gap-2 flex-shrink-0">
              <span>🇮🇳</span>
              <span>+91</span>
            </div>
            <input
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="98765 43210"
              className="flex-1 bg-muted border border-border rounded-xl px-4 py-3
                text-foreground text-[13px] placeholder:text-muted-foreground
                focus:outline-none focus:border-primary transition-colors"
            />
          </div>
          <button
            onClick={handleSave}
            disabled={whatsapp.length < 10}
            className={`w-full mt-3 py-3 font-bold text-[13px] rounded-xl transition-all ${
              saved
                ? 'bg-success text-white'
                : whatsapp.length >= 10
                ? 'bg-primary text-white'
                : 'bg-muted text-muted-foreground cursor-not-allowed'
            }`}
          >
            {saved ? '✓ Saved!' : 'Save Number'}
          </button>
        </div>
      </div>

      {/* ── Restaurant info ───────────────────────────────── */}
      <div className="mx-4 mb-4">
        <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2">
          Restaurant Info
        </p>
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          {[
            { icon: '📍', label: 'Address',      value: 'MG Road, Indore, MP 452001' },
            { icon: '📞', label: 'Phone',         value: '+91 98765 43210'            },
            { icon: '🕐', label: 'Opening Hours', value: '11:00 AM – 11:00 PM'        },
            { icon: '🌐', label: 'Cuisine',       value: 'North Indian · Mughlai · Biryani' },
          ].map((row, i, arr) => (
            <div
              key={row.label}
              className={`flex items-start gap-3 px-4 py-3 ${
                i < arr.length - 1 ? 'border-b border-border' : ''
              }`}
            >
              <span className="text-base mt-0.5 flex-shrink-0">{row.icon}</span>
              <div className="min-w-0">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                  {row.label}
                </p>
                <p className="text-[13px] text-foreground mt-0.5">{row.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Actions ───────────────────────────────────────── */}
      <div className="mx-4 mb-4 space-y-2">
        <a
          href="https://maps.google.com"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between bg-surface border border-border
            rounded-xl px-4 py-3.5"
        >
          <div className="flex items-center gap-3">
            <span className="text-lg">⭐</span>
            <span className="text-[13px] text-foreground font-medium">Rate on Google</span>
          </div>
          <span className="text-muted-foreground">→</span>
        </a>
        <button className="flex items-center justify-between w-full bg-surface border border-border
          rounded-xl px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="text-lg">📤</span>
            <span className="text-[13px] text-foreground font-medium">Share this restaurant</span>
          </div>
          <span className="text-muted-foreground">→</span>
        </button>
      </div>

      {/* ── Footer ────────────────────────────────────────── */}
      <div className="mx-4 mt-6 text-center">
        <p className="text-[10px] text-muted-foreground">
          Powered by <span className="text-accent font-semibold">QRMenu</span>
        </p>
        <p className="text-[10px] text-muted-foreground mt-0.5">
          Digital ordering for Tier 2 & Tier 3 restaurants
        </p>
      </div>

    </div>
  );
}
