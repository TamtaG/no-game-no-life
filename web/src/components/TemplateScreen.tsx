import { useMemo, useState } from 'react';
import { useCategories, useSaveTemplate, useTemplate } from '../api/hooks';
import type { BlockInput, Category, Template } from '../api/types';
import type { TranslationKey } from '../i18n/en';
import { useI18n } from '../i18n/i18n';
import { todayWeekday } from '../lib/dates';
import { BlockEditor } from './BlockEditor';
import { ConfirmSheet } from './ConfirmSheet';
import { DayColumns } from './DayColumns';

/** A block of the normal week while you edit it: `key` identifies it in the draft. */
interface DraftBlock {
  key: string;
  input: BlockInput;
}

let nextKey = 0;
const newKey = () => `draft-${nextKey++}`;

function toDraft(template: Template): DraftBlock[] {
  return template.blocks.map((b) => ({
    key: b.id,
    input: { weekday: b.weekday, title: b.title, timeLabel: b.timeLabel, note: b.note, categoryKey: b.category.key, hours: b.hours },
  }));
}

/**
 * Edit the normal week (the template new weeks are copied from). Changes stay
 * in a draft until "Save normal week"; weeks already opened never change.
 */
export function TemplateScreen({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const template = useTemplate();
  const categories = useCategories();
  const save = useSaveTemplate();

  /** Your unsaved changes; null = none yet, so the saved normal week is shown. */
  const [edits, setDraft] = useState<DraftBlock[] | null>(null);
  const [selectedDay, setSelectedDay] = useState(todayWeekday);
  const [editing, setEditing] = useState<{ mode: 'add'; weekday: number } | { mode: 'edit'; key: string } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const saved = useMemo(() => (template.data ? toDraft(template.data) : null), [template.data]);
  const draft = edits ?? saved;
  const dirty =
    edits !== null && saved !== null && JSON.stringify(edits.map((d) => d.input)) !== JSON.stringify(saved.map((d) => d.input));

  const categoryOf = (key: string): Category | undefined => categories.data?.find((c) => c.key === key);
  const blocksOf = (d: number) => (draft ?? []).filter((b) => b.input.weekday === d);

  const applyEdit = (input: BlockInput) => {
    if (!editing || !draft) return;
    if (editing.mode === 'add') {
      setDraft([...draft, { key: newKey(), input }]);
    } else {
      const current = draft.find((b) => b.key === editing.key);
      const movedDay = current && current.input.weekday !== input.weekday;
      // A block moved to another day goes to the end of that day.
      setDraft(
        movedDay
          ? [...draft.filter((b) => b.key !== editing.key), { key: editing.key, input }]
          : draft.map((b) => (b.key === editing.key ? { ...b, input } : b)),
      );
    }
    setEditing(null);
  };

  const removeEdited = () => {
    if (editing?.mode !== 'edit' || !draft) return;
    setDraft(draft.filter((b) => b.key !== editing.key));
    setEditing(null);
  };

  const back = () => (dirty ? setConfirmLeave(true) : onBack());
  const editingBlock = editing?.mode === 'edit' ? draft?.find((b) => b.key === editing.key) : undefined;
  const defaultCategory = categories.data?.find((c) => c.key === 'career')?.key ?? categories.data?.[0]?.key ?? '';

  return (
    <>
      <div className="template-bar">
        <button type="button" className="chip-button" onClick={back}>
          ‹ {t('template.back')}
        </button>
        <div className="template-heading">
          <h1 className="week-range">{t('template.title')}</h1>
          <p className="panel-hint">{t('template.hint')}</p>
        </div>
        <div className="template-actions">
          {dirty && <span className="unsaved-pill">{t('template.unsaved')}</span>}
          {dirty && (
            <button type="button" className="chip-button" onClick={() => setDraft(null)}>
              {t('template.discard')}
            </button>
          )}
          <button
            type="button"
            className="button"
            disabled={!dirty || save.isPending}
            onClick={() =>
              draft &&
              save.mutate(
                draft.map((d) => d.input),
                { onSuccess: () => setDraft(null) },
              )
            }
          >
            {t('template.save')}
          </button>
        </div>
      </div>

      {draft === null ? (
        <div className="loading" aria-busy="true">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : (
        <DayColumns
          monday={null}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          onAdd={(weekday) => setEditing({ mode: 'add', weekday })}
          renderDay={(d) => {
            const blocks = blocksOf(d);
            if (blocks.length === 0) return <p className="empty">{t('week.emptyDay')}</p>;
            return blocks.map((b) => {
              const category = categoryOf(b.input.categoryKey);
              return (
                <div
                  key={b.key}
                  className="block block-template"
                  style={{ '--cat': `var(--cat-${b.input.categoryKey}, ${category?.color ?? '#888'})` } as React.CSSProperties}
                >
                  <button
                    type="button"
                    className="block-body"
                    onClick={() => setEditing({ mode: 'edit', key: b.key })}
                    aria-label={t('block.edit', { title: b.input.title })}
                  >
                    <span className="block-title">{b.input.title}</span>
                    <span className="block-meta tabular">
                      <span className="meta-group">
                        <span className="dot" aria-hidden="true" />
                        {b.input.timeLabel}
                      </span>
                      <span className="meta-group">
                        {t(`category.${b.input.categoryKey}` as TranslationKey)} · {b.input.hours}h
                      </span>
                    </span>
                  </button>
                </div>
              );
            });
          }}
        />
      )}

      {editing && categories.data && (
        <BlockEditor
          mode={editing.mode}
          categories={categories.data}
          initial={
            editingBlock?.input ?? {
              weekday: editing.mode === 'add' ? editing.weekday : 0,
              title: '',
              timeLabel: '',
              note: null,
              categoryKey: defaultCategory,
              hours: 1,
            }
          }
          onSave={applyEdit}
          onDelete={editing.mode === 'edit' ? removeEdited : undefined}
          onClose={() => setEditing(null)}
        />
      )}

      {confirmLeave && (
        <ConfirmSheet
          title={t('template.unsaved')}
          body={t('template.leaveBody')}
          confirmLabel={t('template.leaveYes')}
          onConfirm={onBack}
          onClose={() => setConfirmLeave(false)}
        />
      )}
    </>
  );
}
