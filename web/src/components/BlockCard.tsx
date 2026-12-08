import { useState } from 'react';
import { useToggleBlock } from '../api/hooks';
import type { Block } from '../api/types';
import type { TranslationKey } from '../i18n/en';
import { useI18n } from '../i18n/i18n';

export function BlockCard({ block, monday }: { block: Block; monday: string }) {
  const { t } = useI18n();
  const toggle = useToggleBlock(monday);
  const [popKey, setPopKey] = useState(0);

  const onClick = () => {
    if (toggle.isPending) return; // one request per block at a time
    const done = !block.done;
    if (done && block.xp > 0) setPopKey((k) => k + 1); // "+80 XP" floats up right away
    toggle.mutate({ id: block.id, done, xp: block.xp });
  };

  const categoryKey = `category.${block.category.key}` as TranslationKey;

  return (
    <div className="block" data-done={block.done} style={{ '--cat': `var(--cat-${block.category.key}, ${block.category.color})` } as React.CSSProperties}>
      <button
        type="button"
        className="check"
        role="checkbox"
        aria-checked={block.done}
        aria-label={t(block.done ? 'block.untick' : 'block.tick', { title: block.title })}
        onClick={onClick}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </button>
      <div className="block-body">
        <div className="block-title">{block.title}</div>
        <div className="block-meta tabular">
          <span className="meta-group">
            <span className="dot" aria-hidden="true" />
            {block.timeLabel}
          </span>
          <span className="meta-group">
            {t(categoryKey)} · {block.hours}h
          </span>
          {block.xp > 0 && <span className="xp-badge">+{block.xp}</span>}
        </div>
        {block.note && <div className="block-note">{block.note}</div>}
      </div>
      {popKey > 0 && (
        <span key={popKey} className="xp-pop" aria-hidden="true">
          +{block.xp} XP
        </span>
      )}
    </div>
  );
}
