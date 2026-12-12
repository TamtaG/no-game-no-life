import { useEffect } from 'react';
import { useI18n } from '../i18n/i18n';

/** How long the whole intro lasts (ms). Keep in step with the delays in index.css (.welcome). */
const DURATION_MS = 5000;

/**
 * A short full-screen greeting right after signing in or creating an account.
 * Three lines appear one by one, then it fades away and the week (already loading
 * underneath) shows. A tap or any key skips it.
 */
export function WelcomeIntro({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();

  useEffect(() => {
    const timer = window.setTimeout(onDone, DURATION_MS);
    window.addEventListener('keydown', onDone);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onDone);
    };
  }, [onDone]);

  return (
    <div className="welcome" role="status" onClick={onDone}>
      <p className="welcome-line">{t('welcome.line1')}</p>
      <p className="welcome-line">{t('welcome.line2')}</p>
      <p className="welcome-line welcome-luck">{t('welcome.line3')}</p>
    </div>
  );
}
