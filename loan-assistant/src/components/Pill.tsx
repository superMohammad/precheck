import type { ReactElement } from 'react';
import type { StatusTone } from '../domain/rules';
import { TONE_DOT_CLASSES } from './tone';

export interface PillProps {
  tone: StatusTone;
  text: string;
  className?: string;
}

const WRAP_CLASSES: Record<StatusTone, string> = {
  ok: 'bg-ok-bg text-ok-fg border-ok-line',
  warn: 'bg-warn-bg text-warn-fg border-warn-line',
  danger: 'bg-danger-bg text-danger-fg border-danger-line',
  neutral: 'bg-neutral-bg text-neutral-fg border-neutral-line',
};

export function Pill({ tone, text, className }: PillProps): ReactElement {
  const extra = className ?? '';
  return (
    <div
      className={`inline-flex items-center gap-[7px] rounded-full border px-[13px] py-[5px] text-[11.5px] font-bold tracking-[0.4px] ${WRAP_CLASSES[tone]} ${extra}`}
    >
      <span className={`inline-block h-2 w-2 rounded-full ${TONE_DOT_CLASSES[tone]}`} />
      {text}
    </div>
  );
}
