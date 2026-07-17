import type { ReactElement } from 'react';
import { useLocale, useT } from '../i18n/useT';

export function LocaleToggle(): ReactElement {
  const { locale, toggle } = useLocale();
  const t = useT();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.nav.localeToggleAriaLabel}
      className="flex items-center gap-2 rounded-full border border-brown-200/30 px-[11px] py-[5px] text-[11px] font-medium text-brown-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-200"
    >
      <span className="text-[13px]" aria-hidden="true">
        ⇄
      </span>
      {locale === 'en' ? 'EN' : 'AR'}
    </button>
  );
}
