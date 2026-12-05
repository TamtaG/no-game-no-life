import type { Week } from '../api/types';
import type { TranslationKey } from '../i18n/en';
import { useI18n } from '../i18n/i18n';
import { addDays } from '../lib/dates';
import { BlockCard } from './BlockCard';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * Desktop: 7 day columns. Phone: a Mon–Sun strip and one day at a time
 * (CSS shows only the selected column below 768px).
 */
export function WeekView(props: {
  week: Week;
  monday: string;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  today: number | null;
}) {
  const { week, monday, selectedDay, onSelectDay, today } = props;
  const { t, dayMonth } = useI18n();

  return (
    <section className="week">
      <div className="day-strip" role="tablist">
        {DAYS.map((d) => {
          const blocks = week.blocks.filter((b) => b.weekday === d);
          const allDone = blocks.length > 0 && blocks.every((b) => b.done);
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === selectedDay}
              className="day-tab"
              data-today={d === today}
              data-all-done={allDone}
              onClick={() => onSelectDay(d)}
            >
              <span className="day-tab-name">{t(`dayShort.${d}` as TranslationKey)}</span>
              <span className="day-tab-date tabular">{addDays(monday, d).getUTCDate()}</span>
            </button>
          );
        })}
      </div>

      <div className="days">
        {DAYS.map((d) => {
          const blocks = week.blocks.filter((b) => b.weekday === d);
          return (
            <div key={d} className="day" data-selected={d === selectedDay} data-today={d === today}>
              <div className="day-head">
                <span className="day-name">{t(`day.${d}` as TranslationKey)}</span>
                <span className="day-date tabular">{dayMonth(addDays(monday, d))}</span>
                {d === today && <span className="today-pill">{t('week.today')}</span>}
              </div>
              <div className="day-blocks">
                {blocks.length === 0 ? (
                  <p className="empty">{t('week.emptyDay')}</p>
                ) : (
                  blocks.map((b) => <BlockCard key={b.id} block={b} monday={monday} />)
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
