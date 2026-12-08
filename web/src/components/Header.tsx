import type { Me } from '../api/types';
import { useI18n, useTitle } from '../i18n/i18n';

export function Header({ me }: { me: Me | undefined }) {
  const { t, locale, setLocale } = useI18n();
  const titleName = useTitle();
  const progress = me && me.xpForNextLevel > 0 ? Math.min(1, me.xpIntoLevel / me.xpForNextLevel) : 0;

  return (
    <header className="header">
      <div className="header-inner">
        <div className="brand">{t('app.name')}</div>

        <div className="player" aria-live="polite">
          <div className="level-ring" style={{ '--p': progress } as React.CSSProperties}>
            <div className="level-ring-inner">
              <span className="level-ring-label">{t('level.short')}</span>
              <span className="level-number" key={me?.level}>
                {me?.level ?? '·'}
              </span>
            </div>
          </div>
          <div className="player-text">
            <div className="player-title">
              <span className="player-name">{me ? titleName(me.title) : '…'}</span>
              <span className="player-total tabular">{me ? `${me.totalXp} XP` : ''}</span>
            </div>
            <div
              className="xp-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={me?.xpForNextLevel ?? 0}
              aria-valuenow={me?.xpIntoLevel ?? 0}
              aria-label={me ? t('level.toNext', { xp: me.xpForNextLevel - me.xpIntoLevel, next: me.level + 1 }) : ''}
            >
              <div className="xp-bar-fill" style={{ transform: `scaleX(${progress})` }} />
            </div>
            <div className="player-xp tabular">
              {me ? t('level.toNext', { xp: me.xpForNextLevel - me.xpIntoLevel, next: me.level + 1 }) : '\u00a0'}
            </div>
          </div>
        </div>

        <button type="button" className="lang-switch" onClick={() => setLocale(locale === 'ka' ? 'en' : 'ka')}>
          {t('lang.switch')}
        </button>
      </div>
    </header>
  );
}
