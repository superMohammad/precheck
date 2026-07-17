import type { ReactElement, ReactNode } from 'react';

export interface PhoneFrameProps {
  children: ReactNode;
}

export function PhoneFrame({ children }: PhoneFrameProps): ReactElement {
  return (
    <div
      className="w-[404px] rounded-[52px] bg-brown-950 p-[11px] shadow-[0_34px_70px_-18px_rgba(48,30,10,0.6),0_0_0_1px_rgba(0,0,0,0.25),inset_0_0_0_2px_rgba(231,188,145,0.14)]"
    >
      <div className="relative flex h-[812px] w-[382px] flex-col overflow-hidden rounded-[42px] bg-paper">
        {children}
      </div>
    </div>
  );
}
