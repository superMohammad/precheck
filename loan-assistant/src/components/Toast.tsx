import type { ReactElement, ReactNode } from 'react';

export interface ToastProps {
  onClick: () => void;
  children: ReactNode;
  className?: string;
}

export function Toast({ onClick, children, className }: ToastProps): ReactElement {
  const extra = className ?? '';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full animate-[toastIn_0.4s_ease] rounded-2xl border border-line-2 border-s-4 border-s-warn-strong bg-white p-[14px] text-start shadow-[0_14px_30px_-8px_rgba(74,47,22,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500 ${extra}`}
    >
      {children}
    </button>
  );
}
