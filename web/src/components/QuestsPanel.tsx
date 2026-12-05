import { useState, type FormEvent } from 'react';
import { useAddQuest, useToggleQuest } from '../api/hooks';
import type { Quest } from '../api/types';
import { useI18n } from '../i18n/i18n';

function QuestRow({ quest, monday }: { quest: Quest; monday: string }) {
  const { t } = useI18n();
  const toggle = useToggleQuest(monday);
  return (
    <li className="quest" data-done={quest.done}>
      <button
        type="button"
        className="check check-small"
        role="checkbox"
        aria-checked={quest.done}
        aria-label={t(quest.done ? 'block.untick' : 'block.tick', { title: quest.title })}
        onClick={() => !toggle.isPending && toggle.mutate({ id: quest.id, done: !quest.done, xp: quest.xpReward })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </button>
      <span className="quest-title">{quest.title}</span>
      <span className="xp-badge tabular">+{quest.xpReward}</span>
    </li>
  );
}

export function QuestsPanel({ quests, monday }: { quests: Quest[]; monday: string }) {
  const { t } = useI18n();
  const add = useAddQuest(monday);
  const [title, setTitle] = useState('');
  const [xp, setXp] = useState('100');

  const xpNumber = Number(xp);
  const valid = title.trim().length > 0 && Number.isInteger(xpNumber) && xpNumber >= 1 && xpNumber <= 500;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || add.isPending) return;
    add.mutate({ title: title.trim(), xpReward: xpNumber }, { onSuccess: () => setTitle('') });
  };

  return (
    <section className="panel panel-quests">
      <h2 className="panel-title">{t('quests.title')}</h2>
      {quests.length === 0 ? (
        <p className="empty">{t('quests.empty')}</p>
      ) : (
        <ul className="quest-list">
          {quests.map((q) => (
            <QuestRow key={q.id} quest={q} monday={monday} />
          ))}
        </ul>
      )}
      <form className="inline-form" onSubmit={onSubmit}>
        <input
          id="quest-title"
          className="input"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('quests.placeholder')}
          aria-label={t('quests.add')}
        />
        <label className="xp-input" title={t('quests.xpRange')}>
          <input
            id="quest-xp"
            className="input input-xp tabular"
            type="number"
            inputMode="numeric"
            min={1}
            max={500}
            value={xp}
            onChange={(e) => setXp(e.target.value)}
            aria-label={t('quests.xpRange')}
          />
          <span>{t('quests.xp')}</span>
        </label>
        <button type="submit" className="button" disabled={!valid || add.isPending}>
          {t('quests.add')}
        </button>
      </form>
    </section>
  );
}
