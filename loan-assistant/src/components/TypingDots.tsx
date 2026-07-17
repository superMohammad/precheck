import type { ReactElement } from 'react';

export function TypingDots(): ReactElement {
  return (
    <span className="flex gap-1" aria-hidden="true">
      <span className="h-1.5 w-1.5 animate-[dotPulse_1.2s_infinite] rounded-full bg-brown-400" />
      <span className="h-1.5 w-1.5 animate-[dotPulse_1.2s_infinite] rounded-full bg-brown-400 [animation-delay:0.2s]" />
      <span className="h-1.5 w-1.5 animate-[dotPulse_1.2s_infinite] rounded-full bg-brown-400 [animation-delay:0.4s]" />
    </span>
  );
}
