'use client';

import { BottomTab } from '@/lib/types';

interface BottomNavProps {
  activeTab:    BottomTab;
  onTabChange:  (tab: BottomTab) => void;
  cartCount:    number;
  orderCount:   number;
}

const TABS: {
  key:    BottomTab;
  icon:   string;
  label:  string;
}[] = [
  { key: 'menu',    icon: '🍽️',  label: 'Menu'    },
  { key: 'cart',    icon: '🛒',   label: 'Cart'    },
  { key: 'orders',  icon: '📋',   label: 'Orders'  },
  { key: 'account', icon: '👤',   label: 'Account' },
];

export function BottomNav({ activeTab, onTabChange, cartCount, orderCount }: BottomNavProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 bg-header-bg border-t border-border">
      <div className="flex">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const badge =
            tab.key === 'cart'   ? cartCount  :
            tab.key === 'orders' ? orderCount :
            0;

          return (
            <button
              key={tab.key}
              onClick={() => onTabChange(tab.key)}
              className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5
                transition-colors relative ${
                  isActive ? 'text-primary' : 'text-muted-foreground'
                }`}
            >
              {/* Active indicator line at top */}
              {isActive && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] bg-primary rounded-full" />
              )}

              {/* Icon with badge */}
              <div className="relative">
                <span className="text-xl leading-none">{tab.icon}</span>
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 flex items-center
                    justify-center bg-primary text-white text-[9px] font-bold rounded-full px-1">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>

              <span className={`text-[10px] font-medium ${
                isActive ? 'text-primary' : 'text-muted-foreground'
              }`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* iOS home indicator spacer */}
      <div className="h-safe-area-inset-bottom" />
    </div>
  );
}
