'use client';

import { useState, useEffect } from 'react';
import { MenuItem, Variant } from '@/lib/types';

interface VariantSheetProps {
  item:         MenuItem;
  isOpen:       boolean;
  onClose:      () => void;
  onAddToCart:  (
    selection: {
      portion?:               Variant;
      spice?:                 Variant;
      addons?:                Variant[];
      special_instructions?:  string;
    },
    totalPrice: number
  ) => void;
}

export function VariantSheet({ item, isOpen, onClose, onAddToCart }: VariantSheetProps) {
  const [selectedPortion,       setSelectedPortion]       = useState<Variant | undefined>();
  const [selectedSpice,         setSelectedSpice]         = useState<Variant | undefined>();
  const [selectedAddons,        setSelectedAddons]        = useState<Variant[]>([]);
  const [specialInstructions,   setSpecialInstructions]   = useState('');
  const [showInstructions,      setShowInstructions]      = useState(false);
  const [showAdded,             setShowAdded]             = useState(false);

  // Reset state on each open
  useEffect(() => {
    if (isOpen && item.variants) {
      setSelectedPortion(item.variants.portions?.[0]);
      setSelectedSpice(item.variants.spice?.[0]);
      setSelectedAddons([]);
      setSpecialInstructions('');
      setShowInstructions(false);
      setShowAdded(false);
    }
  }, [isOpen, item.variants]);

  const calculateTotal = () => {
    let total = selectedPortion?.price ?? item.price;
    selectedAddons.forEach((a) => { if (a.price) total += a.price; });
    return total;
  };

  const toggleAddon = (addon: Variant) => {
    setSelectedAddons((prev) =>
      prev.some((a) => a.name === addon.name)
        ? prev.filter((a) => a.name !== addon.name)
        : [...prev, addon]
    );
  };

  const handleAddToCart = () => {
    onAddToCart(
      {
        portion:               selectedPortion,
        spice:                 selectedSpice,
        addons:                selectedAddons.length > 0 ? selectedAddons : undefined,
        special_instructions:  specialInstructions.trim() || undefined,
      },
      calculateTotal()
    );
    setShowAdded(true);
    setTimeout(() => { onClose(); setShowAdded(false); }, 900);
  };

  if (!isOpen) return null;

  const hasAnyVariants = item.variants?.portions || item.variants?.spice || item.variants?.addons;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 z-40 animate-fade-in"
        onClick={onClose}
      />

      {/* Sheet */}
      <div className="fixed bottom-0 left-0 right-0 bg-surface rounded-t-2xl z-50
        max-h-[85vh] overflow-y-auto animate-slide-up">

        {/* Sticky header */}
        <div className="sticky top-0 bg-surface border-b border-border px-4 pt-4 pb-3 z-10">
          {/* Drag handle */}
          <div className="w-8 h-1 bg-border rounded-full mx-auto mb-3" />
          <div className="flex items-start justify-between">
            <div className="flex-1 pr-4">
              <h3 className="font-bold text-[16px] text-foreground leading-tight">
                {item.name}
              </h3>
              {item.description && (
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                  {item.description}
                </p>
              )}
              <p className="text-accent font-bold text-[15px] mt-1">₹{item.price}</p>
            </div>
            <button
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-full
                bg-muted text-muted-foreground text-lg leading-none flex-shrink-0"
            >
              ×
            </button>
          </div>
        </div>

        {/* Variant options */}
        <div className="px-4 py-4 space-y-5">

          {/* Portions */}
          {item.variants?.portions && (
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2.5">
                Choose Portion
              </p>
              <div className="flex flex-wrap gap-2">
                {item.variants.portions.map((portion) => (
                  <button
                    key={portion.name}
                    onClick={() => setSelectedPortion(portion)}
                    className={`px-4 py-2 rounded-full text-[13px] font-medium transition-all ${
                      selectedPortion?.name === portion.name
                        ? 'bg-primary text-white'
                        : 'bg-muted border border-border text-muted-foreground'
                    }`}
                  >
                    {portion.name}
                    {portion.price !== undefined && (
                      <span className="ml-1 opacity-80">₹{portion.price}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Spice level */}
          {item.variants?.spice && (
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2.5">
                Spice Level
              </p>
              <div className="flex flex-wrap gap-2">
                {item.variants.spice.map((spice) => {
                  const emoji =
                    spice.name === 'Mild' ? '🌶️' :
                    spice.name === 'Medium' ? '🌶️🌶️' : '🌶️🌶️🌶️';
                  return (
                    <button
                      key={spice.name}
                      onClick={() => setSelectedSpice(spice)}
                      className={`px-4 py-2 rounded-full text-[13px] font-medium transition-all ${
                        selectedSpice?.name === spice.name
                          ? 'bg-primary text-white'
                          : 'bg-muted border border-border text-muted-foreground'
                      }`}
                    >
                      {emoji} {spice.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {item.variants?.addons && (
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2.5">
                Add-ons <span className="normal-case">(optional)</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {item.variants.addons.map((addon) => {
                  const selected = selectedAddons.some((a) => a.name === addon.name);
                  return (
                    <button
                      key={addon.name}
                      onClick={() => toggleAddon(addon)}
                      className={`px-4 py-2 rounded-full text-[13px] font-medium transition-all ${
                        selected
                          ? 'bg-success/15 border-2 border-success text-success'
                          : 'bg-muted border border-border text-muted-foreground'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {addon.name}
                      {addon.price !== undefined && (
                        <span className="ml-1 opacity-80">+₹{addon.price}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special instructions — always shown, collapsible */}
          <div className="border-t border-border pt-4">
            <button
              onClick={() => setShowInstructions((v) => !v)}
              className="flex items-center justify-between w-full"
            >
              <div className="flex items-center gap-2">
                <span className="text-[13px] text-foreground font-medium">
                  ✏️ Special Instructions
                </span>
                <span className="text-[10px] text-muted-foreground">(optional)</span>
              </div>
              <span className={`text-muted-foreground text-sm transition-transform duration-200 ${
                showInstructions ? 'rotate-180' : ''
              }`}>
                ▾
              </span>
            </button>

            {showInstructions && (
              <div className="mt-3 animate-fade-in">
                <textarea
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="e.g. Not too salty, less oil, extra crispy, no onions..."
                  maxLength={200}
                  rows={3}
                  className="w-full bg-muted border border-border rounded-xl px-4 py-3
                    text-foreground text-[13px] placeholder:text-muted-foreground/60
                    focus:outline-none focus:border-primary transition-colors resize-none
                    leading-relaxed"
                />
                <div className="flex justify-between mt-1">
                  <p className="text-[10px] text-muted-foreground">
                    We&apos;ll pass this note to the kitchen
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {specialInstructions.length}/200
                  </p>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Sticky footer */}
        <div className="sticky bottom-0 bg-surface border-t border-border px-4 py-4">
          <div className="flex justify-between items-center mb-3">
            <span className="text-muted-foreground text-sm">Total:</span>
            <span className="text-accent font-bold text-lg">₹{calculateTotal()}</span>
          </div>
          <button
            onClick={handleAddToCart}
            className={`w-full py-4 font-bold text-[15px] rounded-xl transition-all ${
              showAdded
                ? 'bg-success text-white'
                : 'bg-primary text-white active:opacity-90'
            }`}
          >
            {showAdded ? '✓ Added to Cart!' : 'Add to Cart'}
          </button>
        </div>

      </div>
    </>
  );
}
