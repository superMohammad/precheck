import type { ReactElement, ReactNode } from 'react';

export interface SectionLabelProps {
  children: ReactNode;
}

export function SectionLabel({ children }: SectionLabelProps): ReactElement {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-[0.6px] text-brown-500">
      {children}
    </div>
  );
}
