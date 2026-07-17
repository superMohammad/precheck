import type { ReactElement, ReactNode } from 'react';

export interface BottomSheetProps {
  onScrimClick: () => void;
  scrimAriaLabel: string;
  children: ReactNode;
}

export function BottomSheet({ onScrimClick, scrimAriaLabel, children }: BottomSheetProps): ReactElement {
  return (
    <div className="absolute inset-0 z-50 flex items-end">
      <button
        type="button"
        aria-label={scrimAriaLabel}
        onClick={onScrimClick}
        className="absolute inset-0 bg-black/45"
      />
      <div className="relative w-full animate-[sheetUp_0.34s_ease] rounded-t-[26px] bg-white p-[20px] pb-[26px] shadow-[0_-12px_40px_rgba(37,23,8,0.3)]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-brown-200" />
        {children}
      </div>
    </div>
  );
}
