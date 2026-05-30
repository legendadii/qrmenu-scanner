'use client';

import { useState } from 'react';

interface ReviewPromptProps {
  orderId:          number;
  restaurantName:   string;
  googleReviewUrl:  string;
  onSubmit: (rating: number, comment: string) => void;
}

type Stage = 'stars' | 'comment' | 'submitted';

export function ReviewPrompt({
  orderId, restaurantName, googleReviewUrl, onSubmit,
}: ReviewPromptProps) {
  const [stage,        setStage]        = useState<Stage>('stars');
  const [rating,       setRating]       = useState(0);
  const [hovered,      setHovered]      = useState(0);
  const [comment,      setComment]      = useState('');
  const [submitting,   setSubmitting]   = useState(false);

  const isPositive = rating >= 4;

  // ── Stage 1: Star rating ──────────────────────────────────────────────────
  const handleStarClick = (star: number) => {
    setRating(star);
    // Slight delay so the star fill animation plays before moving on
    setTimeout(() => setStage('comment'), 350);
  };

  // ── Stage 2: Submit review ────────────────────────────────────────────────
  const handleSubmit = async () => {
    setSubmitting(true);
    // In production: POST /api/menu/{slug}/review with { order_id, rating, comment }
    // For demo: just simulate the save
    await new Promise((r) => setTimeout(r, 600));
    onSubmit(rating, comment);
    setStage('submitted');
    setSubmitting(false);
  };

  const LABELS: Record<number, string> = {
    1: 'Poor',
    2: 'Below average',
    3: 'Average',
    4: 'Good',
    5: 'Excellent!',
  };

  // ── Stage 1: Stars ────────────────────────────────────────────────────────
  if (stage === 'stars') {
    return (
      <div className="bg-surface rounded-xl p-4 border border-border animate-fade-in">
        <p className="text-[13px] font-semibold text-foreground text-center mb-1">
          How was your experience?
        </p>
        <p className="text-[11px] text-muted-foreground text-center mb-4">
          Rate your visit to {restaurantName}
        </p>

        {/* Stars */}
        <div className="flex justify-center gap-2 mb-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              onClick={() => handleStarClick(star)}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(0)}
              className="text-4xl transition-all duration-150 active:scale-110"
            >
              <span className={
                star <= (hovered || rating)
                  ? 'text-accent'
                  : 'text-border'
              }>★</span>
            </button>
          ))}
        </div>

        {/* Label */}
        <p className={`text-[12px] text-center font-medium h-4 transition-all ${
          (hovered || rating) ? 'text-accent opacity-100' : 'opacity-0'
        }`}>
          {LABELS[hovered || rating] || ''}
        </p>
      </div>
    );
  }

  // ── Stage 2: Comment ──────────────────────────────────────────────────────
  if (stage === 'comment') {
    return (
      <div className="bg-surface rounded-xl p-4 border border-border animate-fade-in">

        {/* Rating display */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <span
                key={s}
                className={`text-lg ${s <= rating ? 'text-accent' : 'text-border'}`}
              >
                ★
              </span>
            ))}
          </div>
          <span className="text-[12px] text-muted-foreground font-medium">
            {LABELS[rating]}
          </span>
        </div>

        {/* Contextual heading */}
        <p className="text-[13px] font-semibold text-foreground mb-1">
          {isPositive
            ? 'What did you enjoy most? 😊'
            : 'What could we improve? 🙏'}
        </p>
        <p className="text-[11px] text-muted-foreground mb-3">
          {isPositive
            ? 'Your feedback helps us serve you better'
            : 'We take all feedback seriously'}
        </p>

        {/* Comment textarea */}
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={
            isPositive
              ? 'e.g. The Paneer Tikka was amazing, great service...'
              : 'e.g. Food took too long, portion size was small...'
          }
          rows={3}
          maxLength={300}
          className="w-full bg-muted border border-border rounded-xl px-4 py-3
            text-foreground text-[13px] placeholder:text-muted-foreground/60
            focus:outline-none focus:border-primary transition-colors resize-none
            leading-relaxed mb-1"
        />
        <div className="flex justify-between mb-3">
          <p className="text-[10px] text-muted-foreground">Optional</p>
          <p className="text-[10px] text-muted-foreground">{comment.length}/300</p>
        </div>

        {/* Buttons */}
        <div className="flex gap-2">
          <button
            onClick={() => { setComment(''); handleSubmit(); }}
            className="flex-1 py-2.5 bg-muted border border-border
              text-muted-foreground text-[12px] font-medium rounded-xl"
          >
            Skip
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-[2] py-2.5 bg-primary text-white text-[13px]
              font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              'Submit Review'
            )}
          </button>
        </div>
      </div>
    );
  }

  // ── Stage 3: Submitted ────────────────────────────────────────────────────
  return (
    <div className="bg-surface rounded-xl p-4 border border-border animate-fade-in">

      {/* Thank you */}
      <div className="text-center mb-4">
        <p className="text-2xl mb-1">{isPositive ? '🙏' : '💪'}</p>
        <p className="text-[14px] font-bold text-foreground">
          {isPositive ? 'Thank you for your kind words!' : 'Thank you for the feedback!'}
        </p>
        <p className="text-[11px] text-muted-foreground mt-1">
          {isPositive
            ? 'Your review helps us keep improving'
            : "We’ll work on making things better"}
        </p>
      </div>

      {/* Star display */}
      <div className="flex justify-center gap-1 mb-4">
        {[1, 2, 3, 4, 5].map((s) => (
          <span key={s} className={`text-xl ${s <= rating ? 'text-accent' : 'text-border'}`}>
            ★
          </span>
        ))}
      </div>

      {/* Google nudge — only for happy customers */}
      {isPositive && (
        <div className="border-t border-border pt-4">
          <p className="text-[12px] text-muted-foreground text-center mb-3">
            Mind sharing on Google? It helps others find us 🗺️
          </p>
          <a
            href={googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-3
              bg-white text-[#1a1a1a] font-bold text-[13px] rounded-xl
              border border-[#e0e0e0] active:opacity-80 transition-opacity"
          >
            {/* Google G logo in SVG — no external image */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Leave a Google Review
          </a>
          <p className="text-[10px] text-muted-foreground text-center mt-2">
            Opens Google Maps · takes 30 seconds
          </p>
        </div>
      )}

      {/* Private feedback note for negative reviews */}
      {!isPositive && (
        <div className="border-t border-border pt-3">
          <p className="text-[11px] text-muted-foreground text-center">
            Your feedback has been shared directly with the restaurant team.
          </p>
        </div>
      )}
    </div>
  );
}
