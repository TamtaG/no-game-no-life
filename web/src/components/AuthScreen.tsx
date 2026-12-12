import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../api/client';
import { keys } from '../api/hooks';
import type { TranslationKey } from '../i18n/en';
import { useI18n } from '../i18n/i18n';

/** Turns an API error into a friendly message (a wrong email and a wrong password read the same). */
function messageFor(error: unknown): TranslationKey | string {
  if (!(error instanceof ApiError)) return 'auth.error.network';
  if (error.status === 0) return 'auth.error.network';
  if (error.status === 401) return 'auth.error.credentials';
  if (error.status === 409) return 'auth.error.exists';
  if (error.status === 429) return 'auth.error.tooMany';
  if (error.status === 403) return error.message === 'Sign-up is closed' ? 'auth.error.closed' : 'auth.error.invite';
  return error.message; // a validation message from the API (400)
}

/** Sign in, or create an account with an invite code. Shown whenever nobody is signed in. */
export function AuthScreen({ onSignedIn }: { onSignedIn: () => void }) {
  const { t, locale, setLocale } = useI18n();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'signIn' | 'register'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const me =
        mode === 'signIn'
          ? await api.signIn({ email, password })
          : await api.register({ email, name, password, inviteCode, locale });
      // Nothing from a previous user survives; "who am I" is updated in place (not removed),
      // so the screen watching it switches to the app at once.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.me[0] });
      onSignedIn();
      queryClient.setQueryData(keys.me, me);
    } catch (err) {
      const message = messageFor(err);
      setError(message.startsWith('auth.') ? t(message as TranslationKey) : message);
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(mode === 'signIn' ? 'register' : 'signIn');
    setError(null);
  };

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="auth-top">
          <span className="brand">{t('app.name')}</span>
          <button type="button" className="chip-button" onClick={() => setLocale(locale === 'ka' ? 'en' : 'ka')}>
            {t('lang.switch')}
          </button>
        </div>
        <div className="auth-ring" aria-hidden="true">
          <span>1</span>
        </div>
        <p className="auth-tagline">{t('auth.tagline')}</p>
        <h1 className="auth-title">{t(mode === 'signIn' ? 'auth.signIn' : 'auth.register')}</h1>

        <form className="editor" onSubmit={submit} noValidate>
          {mode === 'register' && (
            <div className="field">
              <label className="field-label" htmlFor="auth-name">
                {t('auth.name')}
              </label>
              <input id="auth-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="auth-email">
              {t('auth.email')}
            </label>
            <input
              id="auth-email"
              className="input"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="auth-password">
              {t(mode === 'signIn' ? 'auth.password' : 'auth.passwordNew')}
            </label>
            <input
              id="auth-password"
              className="input"
              type="password"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {mode === 'register' && (
            <div className="field">
              <label className="field-label" htmlFor="auth-invite">
                {t('auth.invite')}
              </label>
              <input id="auth-invite" className="input" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} autoComplete="off" />
              <p className="field-note">{t('auth.inviteHint')}</p>
            </div>
          )}

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="button button-big"
            disabled={busy || !email.trim() || !password || (mode === 'register' && (!name.trim() || password.length < 8 || !inviteCode.trim()))}
          >
            {t(mode === 'signIn' ? 'auth.signIn' : 'auth.register')}
          </button>
        </form>

        <button type="button" className="link-button auth-switch" onClick={switchMode}>
          {t(mode === 'signIn' ? 'auth.toRegister' : 'auth.toSignIn')}
        </button>
      </div>
    </main>
  );
}
