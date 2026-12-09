import { useState } from 'react';
import { useToggleBlock } from '../api/hooks';
import type { Block } from '../api/types';
import type { TranslationKey } from '../i18n/en';
import { useI18n } from '../i18n/i18n';

export function BlockCard({ block, monday, onEdit }: { block: Block; monday: string; onEdit: (block: Block) => void }) {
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
      <button type="button" className="block-body" onClick={() => onEdit(block)} aria-label={t('block.edit', { title: block.title })}>
        <span className="block-title">{block.title}</span>
        <span className="block-meta tabular">
          <span className="meta-group">
            <span className="dot" aria-hidden="true" />
            {block.timeLabel}
          </span>
          <span className="meta-group">
            {t(categoryKey)} · {block.hours}h
          </span>
          {block.xp > 0 && <span className="xp-badge">+{block.xp}</span>}
        </span>
        {block.note && <span className="block-note">{block.note}</span>}
      </button>
      {popKey > 0 && (
        <span key={popKey} className="xp-pop" aria-hidden="true">
          +{block.xp} XP
        </span>
      )}
    </div>
  );
}
