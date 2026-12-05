import { createContext, useContext } from 'react';
import { en, type TranslationKey } from './en';

export type Locale = 'ka' | 'en';

export interface I18n {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** t('level.label', { level: 4 }) → "დონე 4" */
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  /** "30 ნოე" / "30 Nov" (UTC calendar date). */
  dayMonth: (date: Date) => string;
}

export const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/** "პოლიმათი 2" / "Polymath 2" for a title past the top of the ladder. */
export function useTitle() {
  const { t } = useI18n();
  return (title: { key: string; rank: number }) => {
    const key = `title.${title.key}` as TranslationKey;
    const name = key in en ? t(key) : title.key;
    return title.rank > 1 ? `${name} ${title.rank}` : name;
  };
}
