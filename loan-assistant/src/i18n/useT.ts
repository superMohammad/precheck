import { useAppStore } from '../store/useAppStore';
import { dictionaryFor } from './dictionaries';
import type { Locale, Translations } from './types';

export function useT(): Translations {
  const locale = useAppStore((s) => s.locale);
  return dictionaryFor(locale);
}

export interface LocaleControls {
  locale: Locale;
  toggle: () => void;
}

export function useLocale(): LocaleControls {
  const locale = useAppStore((s) => s.locale);
  const toggleLocale = useAppStore((s) => s.toggleLocale);
  return { locale, toggle: toggleLocale };
}
