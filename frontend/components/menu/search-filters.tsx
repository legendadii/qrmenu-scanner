'use client';

import { DietaryFilter } from '@/lib/types';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="mx-4 mt-4 relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
        🔍
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search dishes..."
        className="w-full bg-muted border border-border rounded-[10px] py-2.5 pl-10 pr-4 text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:border-primary transition-colors"
      />
    </div>
  );
}

interface DietaryFiltersProps {
  activeFilter: DietaryFilter;
  onFilterChange: (filter: DietaryFilter) => void;
}

export function DietaryFilters({ activeFilter, onFilterChange }: DietaryFiltersProps) {
  const filters: { key: DietaryFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'veg', label: 'Veg 🟢' },
    { key: 'jain', label: 'Jain 🌿' },
    { key: 'halal', label: 'Halal ☪' },
  ];

  return (
    <div className="flex gap-2 px-4 mt-3 overflow-x-auto scrollbar-hide pb-1">
      {filters.map((filter) => (
        <button
          key={filter.key}
          onClick={() => onFilterChange(filter.key)}
          className={`px-4 py-1.5 rounded-[20px] text-xs font-medium whitespace-nowrap transition-all ${
            activeFilter === filter.key
              ? 'bg-primary text-white'
              : 'bg-muted border border-border text-muted-foreground'
          }`}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
