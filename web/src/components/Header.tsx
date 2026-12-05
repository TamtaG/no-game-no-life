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
          <div className="level-badge" key={me?.level}>
            <span className="level-number">{me?.level ?? '·'}</span>
          </div>
          <div className="player-text">
            <div className="player-title">
              {me ? titleName(me.title) : '…'}
              <span className="player-level">{me ? t('level.label', { level: me.level }) : ''}</span>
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
            <div className="player-xp">
              {me ? (
                <>
                  <span className="tabular">{t('level.toNext', { xp: me.xpForNextLevel - me.xpIntoLevel, next: me.level + 1 })}</span>
                  <span className="muted tabular">{t('level.total', { xp: me.totalXp })}</span>
                </>
              ) : (
                ' '
              )}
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
