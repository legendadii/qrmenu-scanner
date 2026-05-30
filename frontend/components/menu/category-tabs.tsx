'use client';

import { useRef, useEffect } from 'react';

interface CategoryTabsProps {
  categories:       string[];
  activeCategory:   string;
  onCategoryClick:  (category: string) => void;
}

export function CategoryTabs({ categories, activeCategory, onCategoryClick }: CategoryTabsProps) {
  const containerRef  = useRef<HTMLDivElement>(null);
  const activeTabRef  = useRef<HTMLButtonElement>(null);

  // Auto-scroll active tab into view horizontally
  useEffect(() => {
    if (activeTabRef.current && containerRef.current) {
      const container = containerRef.current;
      const tab       = activeTabRef.current;
      const scrollLeft =
        tab.offsetLeft - container.offsetWidth / 2 + tab.offsetWidth / 2;
      container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    }
  }, [activeCategory]);

  return (
    // top-[68px] = header height (68px). Adjust if you change header padding.
    <div className="sticky top-[68px] z-10 bg-background border-b border-border">
      <div
        ref={containerRef}
        className="flex gap-2 px-4 py-2.5 overflow-x-auto scrollbar-hide"
      >
        {categories.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              ref={isActive ? activeTabRef : null}
              onClick={() => onCategoryClick(category)}
              className={`px-4 py-1.5 rounded-full text-[12px] font-semibold
                whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-primary text-white'
                    : 'bg-muted border border-border text-muted-foreground'
                }`}
            >
              {category}
            </button>
          );
        })}
      </div>
    </div>
  );
}
