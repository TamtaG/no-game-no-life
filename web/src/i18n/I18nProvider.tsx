import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, type TranslationKey } from './en';
import { I18nContext, type I18n, type Locale } from './i18n';
import { ka } from './ka';

const dictionaries: Record<Locale, Record<TranslationKey, string>> = { ka, en };
const STORAGE_KEY = 'ngnl.locale';

function savedLocale(): Locale {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'ka' || value === 'en') return value;
  } catch {
    /* storage blocked: fall back to the default */
  }
  return 'ka'; // Georgian-first
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(savedLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* not critical */
    }
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = dictionaries[locale];
    return {
      locale,
      setLocale,
      t: (key, vars) =>
        dict[key].replace(/\{(\w+)\}/g, (match, name: string) => (vars && name in vars ? String(vars[name]) : match)),
      // Month names come from our own translations: not every browser ships Georgian date names.
      dayMonth: (date) => `${date.getUTCDate()} ${dict[`monthShort.${date.getUTCMonth()}` as TranslationKey]}`,
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

