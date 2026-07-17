import type { StatusTone } from '../domain/rules';

// Full literal class strings (not template-interpolated) so Tailwind's
// scanner can statically discover every utility used.
export const TONE_SURFACE_CLASSES: Record<StatusTone, string> = {
  ok: 'bg-ok-bg text-ok-fg border-ok-line',
  warn: 'bg-warn-bg text-warn-fg border-warn-line',
  danger: 'bg-danger-bg text-danger-fg border-danger-line',
  neutral: 'bg-neutral-bg text-neutral-fg border-neutral-line',
};

export const TONE_CHIP_CLASSES: Record<StatusTone, string> = {
  ok: 'bg-ok-bg text-ok-chip',
  warn: 'bg-warn-bg text-warn-fg',
  danger: 'bg-danger-bg text-danger-strong',
  neutral: 'bg-neutral-bg text-neutral-chip',
};

export const TONE_DOT_CLASSES: Record<StatusTone, string> = {
  ok: 'bg-ok-fg',
  warn: 'bg-warn-fg',
  danger: 'bg-danger-fg',
  neutral: 'bg-neutral-fg',
};
