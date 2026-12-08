import { useState } from 'react';
import type { Me } from '../api/types';
import { useI18n, useTitle } from '../i18n/i18n';
import { SettingsSheet } from './SettingsSheet';

export function Header({ me }: { me: Me | undefined }) {
  const { t } = useI18n();
  const [settingsOpen, setSettingsOpen] = useState(false);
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

        <button
          type="button"
          className="icon-button settings-button"
          onClick={() => setSettingsOpen(true)}
          aria-label={t('settings.open')}
          aria-haspopup="dialog"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.6a7.6 7.6 0 0 1-1.7 1l-.4 2H11l-.4-2a7.6 7.6 0 0 1-1.7-1l-1.9.6-1.8-3.1 1.6-1.2a7.7 7.7 0 0 1 0-2L5.2 10.3 7 7.2l1.9.6a7.6 7.6 0 0 1 1.7-1L11 4.8h3.6l.4 2a7.6 7.6 0 0 1 1.7 1l1.9-.6 1.8 3.1-1.6 1.2a7.7 7.7 0 0 1 0 2Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </header>
  );
}
