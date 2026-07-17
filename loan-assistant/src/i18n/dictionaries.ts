import { ar } from './ar';
import { en } from './en';
import type { Locale, Translations } from './types';

const dictionaries: Record<Locale, Translations> = { en, ar };

export function dictionaryFor(locale: Locale): Translations {
  return dictionaries[locale];
}
