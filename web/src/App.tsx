import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_URL, ApiError, SIGNED_OUT_EVENT } from './api/client';
import { keys, useBlockEditing, useCategories, useMe, useSaveWeekAsTemplate, useWeek } from './api/hooks';
import type { Block, BlockInput } from './api/types';
import { AttemptsPanel } from './components/AttemptsPanel';
import { AuthScreen } from './components/AuthScreen';
import { WelcomeIntro } from './components/WelcomeIntro';
import { BlockEditor } from './components/BlockEditor';
import { ConfirmSheet } from './components/ConfirmSheet';
import { Header } from './components/Header';
import { QuestsPanel } from './components/QuestsPanel';
import { TemplateScreen } from './components/TemplateScreen';
import { WeekNav } from './components/WeekNav';
import { WeekView } from './components/WeekView';
import { useI18n } from './i18n/i18n';
import { currentMonday, todayWeekday } from './lib/dates';

type Editing = { mode: 'add'; weekday: number } | { mode: 'edit'; block: Block } | null;

/** Only the fields that changed, so an edit never resends (or re-pays) what stayed the same. */
function changedFields(block: Block, input: BlockInput): Partial<BlockInput> {
  const before: BlockInput = {
    weekday: block.weekday,
    title: block.title,
    timeLabel: block.timeLabel,
    note: block.note,
    categoryKey: block.category.key,
    hours: block.hours,
  };
  return Object.fromEntries(
    (Object.keys(input) as (keyof BlockInput)[]).filter((k) => input[k] !== before[k]).map((k) => [k, input[k]]),
  ) as Partial<BlockInput>;
}

export default function App() {
  const { t } = useI18n();
  const [view, setView] = useState<'week' | 'template'>('week');
  const [monday, setMonday] = useState(currentMonday);
  const isThisWeek = monday === currentMonday();
  const [selectedDay, setSelectedDay] = useState(todayWeekday);
  const [editing, setEditing] = useState<Editing>(null);
  const [confirmSaveAsTemplate, setConfirmSaveAsTemplate] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const endWelcome = useCallback(() => setWelcome(false), []);

  const queryClient = useQueryClient();
  const me = useMe();
  const signedIn = Boolean(me.data);
  const week = useWeek(monday, signedIn);
  const categories = useCategories(signedIn);

  // The API said "not signed in" while we thought we were (e.g. the session expired):
  // ask who we are again → sign-in screen. Only when signed in, so a signed-out /me
  // answering 401 doesn't start a loop.
  useEffect(() => {
    const onSignedOut = () => {
      if (queryClient.getQueryData(keys.me)) void queryClient.resetQueries({ queryKey: keys.me });
    };
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
  }, [queryClient]);
  const blocks = useBlockEditing(monday);
  const saveAsTemplate = useSaveWeekAsTemplate(monday);

  const changeWeek = (next: string) => {
    setMonday(next);
    // Phone view: open on today in this week, on Monday in other weeks.
    setSelectedDay(next === currentMonday() ? todayWeekday() : 0);
  };

  const saveEdit = (input: BlockInput) => {
    const close = { onSuccess: () => setEditing(null) };
    if (editing?.mode === 'add') blocks.add.mutate(input, close);
    if (editing?.mode === 'edit') {
      const patch = changedFields(editing.block, input);
      if (Object.keys(patch).length === 0) setEditing(null);
      else blocks.update.mutate({ id: editing.block.id, patch }, close);
    }
  };

  if (me.error instanceof ApiError && me.error.status === 401) return <AuthScreen onSignedIn={() => setWelcome(true)} />;
  if (me.isPending) {
    return (
      <main className="main">
        <div className="loading" aria-busy="true">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      </main>
    );
  }

  const error = me.error ?? week.error;
  const defaultCategory = categories.data?.find((c) => c.key === 'career')?.key ?? categories.data?.[0]?.key ?? '';
  const busy = blocks.add.isPending || blocks.update.isPending || blocks.remove.isPending;

  return (
    <>
      {welcome && <WelcomeIntro onDone={endWelcome} />}
      <Header me={me.data} />
      <main className="main">
        {view === 'template' ? (
          <TemplateScreen onBack={() => setView('week')} />
        ) : (
          <>
            <WeekNav
              monday={monday}
              week={week.data}
              onChange={changeWeek}
              onOpenTemplate={() => setView('template')}
              onSaveAsTemplate={() => setConfirmSaveAsTemplate(true)}
            />

            {error ? (
              <div className="error-card" role="alert">
                <p>{t('app.loadError', { url: API_URL })}</p>
                <button type="button" className="button" onClick={() => void Promise.all([me.refetch(), week.refetch()])}>
                  {t('app.retry')}
                </button>
              </div>
            ) : !week.data ? (
              <div className="loading" aria-busy="true">
                <div className="skeleton" />
                <div className="skeleton" />
                <div className="skeleton" />
              </div>
            ) : (
              <>
                <WeekView
                  week={week.data}
                  monday={monday}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                  today={isThisWeek ? todayWeekday() : null}
                  onEditBlock={(block) => setEditing({ mode: 'edit', block })}
                  onAddBlock={(weekday) => setEditing({ mode: 'add', weekday })}
                />
                <div className="panels">
                  <QuestsPanel quests={week.data.quests} monday={monday} />
                  <AttemptsPanel attempts={week.data.attempts} monday={monday} />
                </div>
              </>
            )}
          </>
        )}
      </main>

      {editing && categories.data && (
        <BlockEditor
          mode={editing.mode}
          categories={categories.data}
          initial={
            editing.mode === 'edit'
              ? {
                  weekday: editing.block.weekday,
                  title: editing.block.title,
                  timeLabel: editing.block.timeLabel,
                  note: editing.block.note,
                  categoryKey: editing.block.category.key,
                  hours: editing.block.hours,
                }
              : { weekday: editing.weekday, title: '', timeLabel: '', note: null, categoryKey: defaultCategory, hours: 1 }
          }
          done={editing.mode === 'edit' && editing.block.done}
          xp={editing.mode === 'edit' ? editing.block.xp : 0}
          busy={busy}
          onSave={saveEdit}
          onDelete={
            editing.mode === 'edit'
              ? () => blocks.remove.mutate(editing.block.id, { onSuccess: () => setEditing(null) })
              : undefined
          }
          onClose={() => setEditing(null)}
        />
      )}

      {confirmSaveAsTemplate && week.data && (
        <ConfirmSheet
          title={t('template.confirmTitle')}
          body={t('template.confirmBody', { count: week.data.blocks.length })}
          confirmLabel={t('template.confirmYes')}
          busy={saveAsTemplate.isPending}
          onConfirm={() => saveAsTemplate.mutate(undefined, { onSuccess: () => setConfirmSaveAsTemplate(false) })}
          onClose={() => setConfirmSaveAsTemplate(false)}
        />
      )}
    </>
  );
}
