import type { ReactElement, ReactNode } from 'react';

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps): ReactElement {
  const extra = className ?? '';
  return (
    <div
      className={`rounded-[18px] border border-line-2 bg-white shadow-[0_10px_24px_-12px_rgba(139,94,52,0.4)] ${extra}`}
    >
      {children}
    </div>
  );
}
