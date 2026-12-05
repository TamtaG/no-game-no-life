import { useState, type FormEvent } from 'react';
import { useAddAttempt, useRemoveAttempt } from '../api/hooks';
import type { WeekAttempt } from '../api/types';
import { useI18n } from '../i18n/i18n';

const ATTEMPT_XP = 15;

export function AttemptsPanel({ attempts, monday }: { attempts: WeekAttempt[]; monday: string }) {
  const { t } = useI18n();
  const add = useAddAttempt(monday);
  const remove = useRemoveAttempt(monday);
  const [note, setNote] = useState('');

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = note.trim();
    if (!text || add.isPending) return;
    add.mutate({ note: text });
    setNote('');
  };

  return (
    <section className="panel panel-attempts">
      <h2 className="panel-title">
        {t('attempts.title')}
        {attempts.length > 0 && <span className="count-pill tabular">{attempts.length}</span>}
      </h2>
      <p className="panel-hint">{t('attempts.hint', { xp: ATTEMPT_XP })}</p>
      <form className="inline-form" onSubmit={onSubmit}>
        <input
          id="attempt-note"
          className="input"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('attempts.placeholder')}
          aria-label={t('attempts.add')}
        />
        <button type="submit" className="button button-warm" disabled={!note.trim() || add.isPending}>
          {t('attempts.add')} +{ATTEMPT_XP}
        </button>
      </form>
      {attempts.length === 0 ? (
        <p className="empty">{t('attempts.empty')}</p>
      ) : (
        <ul className="attempt-list">
          {attempts.map((a) => (
            <li key={a.id} className="attempt" data-pending={a.id.startsWith('pending-')}>
              <span className="attempt-star" aria-hidden="true">★</span>
              <span className="attempt-note">{a.note}</span>
              {!a.id.startsWith('pending-') && (
                <button type="button" className="link-button" onClick={() => remove.mutate({ id: a.id })}>
                  {t('attempts.remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
