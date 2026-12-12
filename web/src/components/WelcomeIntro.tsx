import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n/i18n';

// Timing (ms). Slow enough to read along as it is "written".
const LETTER_MS = 60; // per letter
const LINE_PAUSE_MS = 700; // breath between lines
const HOLD_MS = 2800; // the finished text stays this long
const FADE_MS = 900; // keep in step with .welcome-leaving in index.css

/**
 * A short full-screen greeting right after signing in or creating an account.
 * The three lines are written out letter by letter in a handwriting font, then it
 * fades away and the week (already loading underneath) shows. A tap or any key skips it.
 */
export function WelcomeIntro({ onDone }: { onDone: () => void }) {
  const { t, locale } = useI18n();
  const lines = useMemo(
    () => [t('welcome.line1'), t('welcome.line2'), t('welcome.line3')].map((line) => Array.from(line)),
    [t],
  );
  const total = lines.reduce((sum, line) => sum + line.length, 0);
  // Letters written so far, across all lines. With "reduce motion" on, everything at once.
  const [shown, setShown] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? total : 0));
  const [leaving, setLeaving] = useState(false);

  // Write one letter at a time; pause at the end of each line.
  useEffect(() => {
    if (shown >= total) return;
    let lineEnd = 0;
    const endsLine = lines.some((line) => (lineEnd += line.length) === shown && shown > 0);
    const timer = window.setTimeout(() => setShown((n) => n + 1), endsLine ? LINE_PAUSE_MS : LETTER_MS);
    return () => window.clearTimeout(timer);
  }, [shown, total, lines]);

  // When everything is written: hold, fade out, then hand over to the week.
  useEffect(() => {
    if (leaving) {
      const timer = window.setTimeout(onDone, FADE_MS);
      return () => window.clearTimeout(timer);
    }
    if (shown < total) return;
    const timer = window.setTimeout(() => setLeaving(true), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [shown, total, leaving, onDone]);

  useEffect(() => {
    window.addEventListener('keydown', onDone);
    return () => window.removeEventListener('keydown', onDone);
  }, [onDone]);

  let index = 0; // position of each letter in the whole text
  return (
    <div className={leaving ? 'welcome welcome-leaving' : 'welcome'} lang={locale} onClick={onDone}>
      <p className="sr-only" role="status">
        {lines.map((line) => line.join('')).join(' ')}
      </p>
      {lines.map((line, l) => (
        <p key={l} className={l === lines.length - 1 ? 'welcome-line welcome-luck' : 'welcome-line'} aria-hidden="true">
          {/* Every letter is laid out from the start (so nothing jumps), and shown when its turn comes. */}
          {line.map((char, c) => (
            <span key={c} className={index++ < shown ? 'welcome-char on' : 'welcome-char'}>
              {char}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
