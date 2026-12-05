import { useState } from 'react';
import { useMe, useWeek } from './api/hooks';
import { AttemptsPanel } from './components/AttemptsPanel';
import { Header } from './components/Header';
import { QuestsPanel } from './components/QuestsPanel';
import { WeekNav } from './components/WeekNav';
import { WeekView } from './components/WeekView';
import { useI18n } from './i18n/i18n';
import { currentMonday, todayWeekday } from './lib/dates';

export default function App() {
  const { t } = useI18n();
  const [monday, setMonday] = useState(currentMonday);
  const isThisWeek = monday === currentMonday();
  const [selectedDay, setSelectedDay] = useState(todayWeekday);

  const me = useMe();
  const week = useWeek(monday);

  const changeWeek = (next: string) => {
    setMonday(next);
    // Phone view: open on today in this week, on Monday in other weeks.
    setSelectedDay(next === currentMonday() ? todayWeekday() : 0);
  };

  const error = me.error ?? week.error;

  return (
    <>
      <Header me={me.data} />
      <main className="main">
        <WeekNav monday={monday} week={week.data} onChange={changeWeek} />

        {error ? (
          <div className="error-card" role="alert">
            <p>{t('app.loadError', { url: import.meta.env.VITE_API_URL ?? 'http://localhost:3100' })}</p>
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
            />
            <div className="panels">
              <QuestsPanel quests={week.data.quests} monday={monday} />
              <AttemptsPanel attempts={week.data.attempts} monday={monday} />
            </div>
          </>
        )}
      </main>
    </>
  );
}
