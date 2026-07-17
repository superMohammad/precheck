import type { ReactElement } from 'react';

export type StatusBarVariant = 'home' | 'default';

export interface StatusBarProps {
  variant: StatusBarVariant;
}

export function StatusBar({ variant }: StatusBarProps): ReactElement {
  const colorClass = variant === 'home' ? 'text-cream bg-transparent' : 'text-ink bg-paper';
  return (
    <div
      className={`z-20 flex h-[38px] flex-none items-center justify-between px-[26px] text-[13px] font-semibold ${colorClass}`}
    >
      <span>9:41</span>
      <span className="flex items-center gap-1.5 text-[12px]" aria-hidden="true">
        ▪▪▪ ⌃ ▮
      </span>
    </div>
  );
}
