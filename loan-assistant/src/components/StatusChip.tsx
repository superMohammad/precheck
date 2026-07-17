import type { ReactElement } from 'react';
import type { StatusTone } from '../domain/rules';
import { TONE_CHIP_CLASSES } from './tone';

export interface StatusChipProps {
  tone: StatusTone;
  text: string;
  className?: string;
}

export function StatusChip({ tone, text, className }: StatusChipProps): ReactElement {
  const extra = className ?? '';
  return (
    <span
      className={`inline-block rounded-full px-[10px] py-[4px] text-[11px] font-bold tracking-[0.3px] whitespace-nowrap ${TONE_CHIP_CLASSES[tone]} ${extra}`}
    >
      {text}
    </span>
  );
}
