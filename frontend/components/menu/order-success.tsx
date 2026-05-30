'use client';

import { useState, useEffect } from 'react';
import { OrderStatus } from '@/lib/types';
import { ReviewPrompt } from '@/components/menu/review-prompt';

interface OrderSuccessProps {
  orderId:          number;
  total:            number;
  tableNumber:      string;
  hasWhatsapp:      boolean;
  loyaltyThreshold: number;
  loyaltyReward:    string;
  googleReviewUrl:  string;
  restaurantName:   string;
  onOrderMore:      () => void;
}

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pending',   label: 'Order\nReceived'  },
  { key: 'confirmed', label: 'Confirmed'         },
  { key: 'preparing', label: 'Being\nPrepared'   },
  { key: 'ready',     label: 'Ready!'            },
];

export function OrderSuccess({
  orderId, total, tableNumber, hasWhatsapp,
  loyaltyThreshold, loyaltyReward, googleReviewUrl,
  restaurantName, onOrderMore,
}: OrderSuccessProps) {
  const [status,         setStatus]         = useState<OrderStatus>('pending');
  const [showReview,     setShowReview]      = useState(false);
  const [reviewDone,     setReviewDone]      = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const visitCount = loyaltyThreshold; // demo: show reward

  // Tick elapsed time
  useEffect(() => {
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Simulate order status progression
  useEffect(() => {
    if      (elapsedSeconds >= 35) setStatus('ready');
    else if (elapsedSeconds >= 20) setStatus('preparing');
    else if (elapsedSeconds >= 10) setStatus('confirmed');
  }, [elapsedSeconds]);

  // Show review prompt after 8 seconds
  useEffect(() => {
    const t = setTimeout(() => setShowReview(true), 8000);
    return () => clearTimeout(t);
  }, []);

  const currentStepIndex = STEPS.findIndex((s) => s.key === status);

  const handleReviewSubmit = (rating: number, comment: string) => {
    // In production: POST to /api/menu/{slug}/review
    console.log('Review submitted:', { orderId, rating, comment });
    setReviewDone(true);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col pb-6">

      {/* ── Success header ─────────────────────────────────── */}
      <div className="flex flex-col items-center pt-12 pb-6 px-4">
        <div className="w-20 h-20 rounded-full border-4 border-success
          flex items-center justify-center mb-5">
          <svg className="w-10 h-10 text-success" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="3"
            strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5L20 7" className="animate-draw-check" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-foreground mb-1">Order Placed! 🎉</h1>
        <p className="text-muted-foreground text-sm text-center">
          Table {tableNumber} · Waiter will bring your order shortly
        </p>
        <p className="text-accent font-bold text-lg mt-2">₹{total}</p>
        <p className="text-muted-foreground text-xs mt-0.5">Order #{orderId}</p>
        {hasWhatsapp && (
          <span className="mt-3 px-3 py-1 bg-success/20 text-success text-xs rounded-full">
            📱 Order updates on WhatsApp
          </span>
        )}
      </div>

      <div className="px-4 space-y-4">

        {/* ── Live order tracker ──────────────────────────── */}
        <div className="bg-surface rounded-xl p-4">
          <h3 className="text-sm font-semibold text-foreground mb-5">
            Live Order Status
          </h3>
          <div className="relative flex items-start justify-between">
            {STEPS.map((_, index) =>
              index < STEPS.length - 1 ? (
                <div
                  key={`line-${index}`}
                  className={`absolute top-4 h-[2px] transition-all duration-500 ${
                    index < currentStepIndex ? 'bg-success' : 'bg-border'
                  }`}
                  style={{
                    left:  `calc(${(index + 0.5) * 25}% + 16px)`,
                    width: `calc(25% - 32px)`,
                  }}
                />
              ) : null
            )}
            {STEPS.map((step, index) => {
              const isCompleted = index < currentStepIndex;
              const isCurrent   = index === currentStepIndex;
              return (
                <div key={step.key} className="flex flex-col items-center flex-1 z-10">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center
                    text-xs font-bold transition-all duration-500 ${
                      isCompleted ? 'bg-success text-white'
                      : isCurrent  ? 'bg-primary text-white animate-pulse-glow'
                      : 'bg-border text-muted-foreground'
                    }`}>
                    {isCompleted ? '✓' : index + 1}
                  </div>
                  <p className={`text-[9px] text-center mt-1.5 leading-tight
                    whitespace-pre-line max-w-[48px] ${
                      isCurrent ? 'text-foreground font-bold' : 'text-muted-foreground'
                    }`}>
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Status message */}
          <p className={`text-[11px] text-center mt-4 font-medium ${
            status === 'ready'     ? 'text-success' :
            status === 'preparing' ? 'text-orange-400' :
            status === 'confirmed' ? 'text-blue-400' : 'text-yellow-400'
          }`}>
            {status === 'pending'   && '⏳ Waiting for kitchen to confirm...'}
            {status === 'confirmed' && '✅ Kitchen confirmed your order!'}
            {status === 'preparing' && '👨‍🍳 Your food is being prepared...'}
            {status === 'ready'     && '🎉 Ready! Waiter is on the way.'}
          </p>
        </div>

        {/* ── Loyalty progress ────────────────────────────── */}
        <div className="bg-surface rounded-xl p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-foreground font-medium">
              Loyalty Rewards
            </span>
            <span className="text-xs text-muted-foreground">
              Visit {visitCount} of {loyaltyThreshold}
            </span>
          </div>
          <div className="h-2 bg-border rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-700"
              style={{ width: `${Math.min((visitCount / loyaltyThreshold) * 100, 100)}%` }}
            />
          </div>
          {visitCount >= loyaltyThreshold ? (
            <div className="mt-3 p-3 bg-accent/15 border border-accent/30
              rounded-lg text-center">
              <span className="text-accent font-bold text-sm">
                🎉 {loyaltyReward}
              </span>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground mt-2">
              {loyaltyThreshold - visitCount} more visit{loyaltyThreshold - visitCount > 1 ? 's' : ''} to earn:{' '}
              <span className="text-accent font-medium">{loyaltyReward}</span>
            </p>
          )}
        </div>

        {/* ── Review prompt (appears after 8s) ────────────── */}
        {showReview && !reviewDone && (
          <ReviewPrompt
            orderId={orderId}
            restaurantName={restaurantName}
            googleReviewUrl={googleReviewUrl}
            onSubmit={handleReviewSubmit}
          />
        )}

        {/* ── Order More ───────────────────────────────────── */}
        <button
          onClick={onOrderMore}
          className="w-full py-3.5 bg-surface border border-border
            text-foreground font-medium text-sm rounded-xl
            active:bg-muted transition-colors"
        >
          ← Order More Items
        </button>

      </div>
    </div>
  );
}
