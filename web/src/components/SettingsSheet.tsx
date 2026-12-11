import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { keys, useMe } from '../api/hooks';
import type { TranslationKey } from '../i18n/en';
import { useI18n, type Locale } from '../i18n/i18n';
import { applyTheme, savedTheme, THEMES, type Theme } from '../lib/theme';

/** Colors for each theme's small preview: [background, card, accent, XP]. Previews show other themes, so they can't use the current theme's tokens. */
const PREVIEW: Record<Theme, [string, string, string, string]> = {
  aurora: ['#0B0D14', '#1A1D2B', '#8B95FF', '#5EE6C8'],
  lumen: ['#F5F6F8', '#FFFFFF', '#2F5BFF', '#0B8F67'],
  mission: ['#0E0F0F', '#1E2121', '#F2B544', '#8FB8A0'],
};

const LOCALES: { value: Locale; label: string }[] = [
  { value: 'ka', label: 'ქართული' },
  { value: 'en', label: 'English' },
];

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, locale, setLocale } = useI18n();
  const [theme, setTheme] = useState<Theme>(savedTheme);
  const me = useMe();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await api.signOut();
    } finally {
      onClose();
      // Forget this user's data, then ask "who am I" again: the 401 shows the sign-in screen.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.me[0] });
      void queryClient.resetQueries({ queryKey: keys.me });
    }
  };
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pickTheme = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
  };

  // Rendered into <body>: the header's backdrop-filter would otherwise trap this
  // position: fixed overlay inside the header instead of covering the page.
  return createPortal(
    <div className="modal-backdrop sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2 id="settings-title" className="sheet-title">
            {t('settings.title')}
          </h2>
          <button ref={closeButton} type="button" className="icon-button" onClick={onClose} aria-label={t('settings.close')}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <fieldset className="setting">
          <legend className="setting-label">{t('settings.theme')}</legend>
          <div className="theme-options">
            {THEMES.map((name) => {
              const [bg, card, accent, xp] = PREVIEW[name];
              return (
                <label key={name} className="theme-option" data-selected={theme === name}>
                  <input
                    type="radio"
                    name="theme"
                    id={`theme-${name}`}
                    value={name}
                    checked={theme === name}
                    onChange={() => pickTheme(name)}
                  />
                  <span className="theme-preview" style={{ background: bg }} aria-hidden="true">
                    <span className="theme-preview-card" style={{ background: card }}>
                      <span className="theme-preview-dot" style={{ background: accent }} />
                      <span className="theme-preview-bar" style={{ background: `linear-gradient(90deg, ${accent}, ${xp})` }} />
                    </span>
                  </span>
                  <span className="theme-name">{t(`theme.${name}` as TranslationKey)}</span>
                  <span className="theme-hint">{t(`theme.${name}.hint` as TranslationKey)}</span>
                </label>
              );
            })}
          </div>
          <p className="setting-note">{t('settings.savedOnDevice')}</p>
        </fieldset>

        <fieldset className="setting">
          <legend className="setting-label">{t('settings.language')}</legend>
          <div className="segmented">
            {LOCALES.map((l) => (
              <label key={l.value} className="segment" data-selected={locale === l.value}>
                <input
                  type="radio"
                  name="locale"
                  id={`locale-${l.value}`}
                  value={l.value}
                  checked={locale === l.value}
                  onChange={() => setLocale(l.value)}
                />
                <span lang={l.value}>{l.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="setting account">
          <p className="setting-note">{me.data ? t('auth.signedInAs', { email: me.data.email }) : ''}</p>
          <button type="button" className="chip-button" onClick={() => void signOut()} disabled={signingOut}>
            {t('auth.signOut')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
