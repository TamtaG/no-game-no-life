import { useEffect, useRef } from 'react';
import type { Title } from '../api/types';
import { useI18n, useTitle } from '../i18n/i18n';

export function LevelUpModal({ level, title, onClose }: { level: number; title: Title; onClose: () => void }) {
  const { t } = useI18n();
  const titleName = useTitle();
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    button.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="level-up" role="dialog" aria-modal="true" aria-labelledby="level-up-title" onClick={(e) => e.stopPropagation()}>
        <div className="level-up-eyebrow">{t('levelUp.heading')}</div>
        <div className="level-up-badge">
          <span>{level}</span>
        </div>
        <h2 id="level-up-title" className="level-up-title">
          {titleName(title)}
        </h2>
        <div className="level-up-level">{t('levelUp.level', { level })}</div>
        <p className="level-up-body">{t('levelUp.body')}</p>
        <button ref={button} type="button" className="button button-big" onClick={onClose}>
          {t('levelUp.continue')}
        </button>
      </div>
    </div>
  );
}
