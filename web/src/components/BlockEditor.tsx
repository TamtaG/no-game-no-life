import { useState, type FormEvent } from 'react';
import type { BlockInput, Category } from '../api/types';
import type { TranslationKey } from '../i18n/en';
import { useI18n } from '../i18n/i18n';
import { Sheet } from './Sheet';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Hours as typed: more than 0, at most 24, at most 2 decimals (same rule as the API). */
function parseHours(value: string): number | null {
  const h = Number(value.replace(',', '.'));
  if (!Number.isFinite(h) || h <= 0 || h > 24 || Math.abs(h * 100 - Math.round(h * 100)) > 1e-6) return null;
  return h;
}

/**
 * The form for adding or editing a block, in a week or in the normal week.
 * It only collects the values; the caller saves them.
 */
export function BlockEditor(props: {
  mode: 'add' | 'edit';
  initial: BlockInput;
  categories: Category[];
  /** Ticked blocks show a note (edits re-pay XP) and the XP that goes with a delete. */
  done?: boolean;
  xp?: number;
  busy?: boolean;
  onSave: (input: BlockInput) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const { mode, initial, categories, done, xp = 0, busy, onSave, onDelete, onClose } = props;
  const { t } = useI18n();
  const [title, setTitle] = useState(initial.title);
  const [weekday, setWeekday] = useState(initial.weekday);
  const [timeLabel, setTimeLabel] = useState(initial.timeLabel);
  const [categoryKey, setCategoryKey] = useState(initial.categoryKey);
  const [hours, setHours] = useState(String(initial.hours));
  const [note, setNote] = useState(initial.note ?? '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const hoursValue = parseHours(hours);
  const valid = title.trim().length > 0 && hoursValue !== null && categoryKey !== '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    onSave({
      weekday,
      title: title.trim(),
      timeLabel: timeLabel.trim(),
      note: note.trim() || null,
      categoryKey,
      hours: hoursValue,
    });
  };

  return (
    <Sheet title={t(mode === 'add' ? 'editor.addTitle' : 'editor.editTitle')} onClose={onClose}>
      <form className="editor" onSubmit={submit}>
        <div className="field">
          <label className="field-label" htmlFor="block-title">
            {t('editor.title')}
          </label>
          <input
            id="block-title"
            className="input"
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('editor.titlePlaceholder')}
            autoComplete="off"
          />
        </div>

        <fieldset className="field">
          <legend className="field-label">{t('editor.day')}</legend>
          <div className="day-picker">
            {DAYS.map((d) => (
              <label key={d} className="day-pick" data-selected={weekday === d}>
                <input type="radio" name="block-day" id={`block-day-${d}`} checked={weekday === d} onChange={() => setWeekday(d)} />
                <span>{t(`dayShort.${d}` as TranslationKey)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field-row">
          <div className="field">
            <label className="field-label" htmlFor="block-time">
              {t('editor.time')}
            </label>
            <input
              id="block-time"
              className="input"
              value={timeLabel}
              maxLength={40}
              onChange={(e) => setTimeLabel(e.target.value)}
              placeholder={t('editor.timePlaceholder')}
              autoComplete="off"
            />
          </div>
          <div className="field field-hours">
            <label className="field-label" htmlFor="block-hours">
              {t('editor.hours')}
            </label>
            <input
              id="block-hours"
              className="input input-xp"
              type="number"
              inputMode="decimal"
              min={0.25}
              max={24}
              step={0.25}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              aria-invalid={hoursValue === null}
            />
          </div>
        </div>
        {hoursValue === null && hours !== '' && <p className="field-error">{t('editor.hoursError')}</p>}

        <fieldset className="field">
          <legend className="field-label">{t('editor.category')}</legend>
          <div className="category-picker">
            {categories.map((c) => (
              <label
                key={c.key}
                className="category-pick"
                data-selected={categoryKey === c.key}
                style={{ '--cat': `var(--cat-${c.key}, ${c.color})` } as React.CSSProperties}
              >
                <input
                  type="radio"
                  name="block-category"
                  id={`block-category-${c.key}`}
                  checked={categoryKey === c.key}
                  onChange={() => setCategoryKey(c.key)}
                />
                <span className="dot" aria-hidden="true" />
                <span>{t(`category.${c.key}` as TranslationKey)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label className="field-label" htmlFor="block-note">
            {t('editor.note')}
          </label>
          <input id="block-note" className="input" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
        </div>

        {done && <p className="field-note">{t('editor.tickedNote')}</p>}

        <div className="editor-actions">
          <button type="submit" className="button button-big" disabled={!valid || busy}>
            {t(mode === 'add' ? 'editor.add' : 'editor.save')}
          </button>
          <button type="button" className="chip-button" onClick={onClose}>
            {t('editor.cancel')}
          </button>
        </div>

        {onDelete &&
          (confirmingDelete ? (
            <div className="delete-confirm" role="alert">
              <p>
                <strong>{t('editor.deleteConfirm')}</strong>
                {done && xp > 0 && <> {t('editor.deleteTicked', { xp })}</>}
              </p>
              <div className="editor-actions">
                <button type="button" className="button button-danger" onClick={onDelete} disabled={busy}>
                  {t('editor.deleteYes')}
                </button>
                <button type="button" className="chip-button" onClick={() => setConfirmingDelete(false)}>
                  {t('editor.cancel')}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="link-button delete-link" onClick={() => setConfirmingDelete(true)}>
              {t('editor.delete')}
            </button>
          ))}
      </form>
    </Sheet>
  );
}
