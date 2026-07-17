import type { ReactElement, ReactNode } from 'react';

export type ActionButtonVariant = 'primary' | 'outline' | 'soft' | 'dangerOutline';

export interface ActionButtonProps {
  variant: ActionButtonVariant;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

const VARIANT_CLASSES: Record<ActionButtonVariant, string> = {
  primary:
    'bg-primary-grad text-cream shadow-[0_8px_18px_-10px_rgba(96,56,8,0.7)] disabled:bg-disabled disabled:shadow-none disabled:cursor-not-allowed',
  outline: 'border-[1.5px] border-brown-300 bg-white text-brown-700',
  soft: 'bg-soft text-brown-700',
  dangerOutline: 'border-[1.5px] border-danger-strong bg-white text-danger-strong',
};

export function ActionButton({
  variant,
  onClick,
  children,
  disabled,
  className,
  ariaLabel,
}: ActionButtonProps): ReactElement {
  const isDisabled = disabled ?? false;
  const extra = className ?? '';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      aria-label={ariaLabel}
      className={`rounded-[14px] px-0 py-[13px] text-[14.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500 focus-visible:ring-offset-2 ${VARIANT_CLASSES[variant]} ${extra}`}
    >
      {children}
    </button>
  );
}
