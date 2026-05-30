'use client';

interface HeaderProps {
  restaurantName: string;
  tableNumber: string;
}

export function Header({ restaurantName, tableNumber }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 bg-header-bg border-b border-border px-4 py-3">
      <div className="flex items-center justify-between">
        {/* Logo */}
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
          <span className="text-white font-bold text-sm">SG</span>
        </div>

        {/* Restaurant Info */}
        <div className="text-center flex-1 mx-4">
          <h1 className="font-bold text-base text-foreground">{restaurantName}</h1>
          <p className="text-[10px] text-muted-foreground">Multi-cuisine • Indore</p>
        </div>

        {/* Table Badge */}
        <div className="px-3 py-1 bg-muted border border-accent rounded-[20px]">
          <span className="text-accent text-[11px] font-medium">{tableNumber}</span>
        </div>
      </div>
    </header>
  );
}

interface WaitTimeBannerProps {
  waitTimeMinutes: number;
}

export function WaitTimeBanner({ waitTimeMinutes }: WaitTimeBannerProps) {
  return (
    <div className="bg-muted px-4 py-2 text-center">
      <span className="text-accent text-xs">
        ⏱ Kitchen is busy — estimated wait {waitTimeMinutes} mins
      </span>
    </div>
  );
}
