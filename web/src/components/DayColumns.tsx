import type { ReactNode } from 'react';
import type { TranslationKey } from '../i18n/en';
import { useI18n } from '../i18n/i18n';
import { addDays } from '../lib/dates';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * The 7-day layout shared by the week and the normal week.
 * Desktop: 7 columns. Phone: a Mon–Sun strip and one day at a time
 * (CSS shows only the selected column below 768px).
 */
export function DayColumns(props: {
  /** The week's Monday, for dates; null for the normal week (no dates). */
  monday: string | null;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  today?: number | null;
  allDone?: (day: number) => boolean;
  renderDay: (day: number) => ReactNode;
  onAdd?: (day: number) => void;
}) {
  const { monday, selectedDay, onSelectDay, today = null, allDone, renderDay, onAdd } = props;
  const { t, dayMonth } = useI18n();

  return (
    <section className="week">
      <div className="day-strip" role="tablist">
        {DAYS.map((d) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={d === selectedDay}
            className="day-tab"
            data-today={d === today}
            data-all-done={allDone?.(d) ?? false}
            onClick={() => onSelectDay(d)}
          >
            <span className="day-tab-name">{t(`dayShort.${d}` as TranslationKey)}</span>
            {monday && <span className="day-tab-date tabular">{addDays(monday, d).getUTCDate()}</span>}
          </button>
        ))}
      </div>

      <div className="days">
        {DAYS.map((d) => (
          <div key={d} className="day" data-selected={d === selectedDay} data-today={d === today}>
            <div className="day-head">
              <span className="day-name">{t(`day.${d}` as TranslationKey)}</span>
              {monday && <span className="day-date tabular">{dayMonth(addDays(monday, d))}</span>}
              {d === today && <span className="today-pill">{t('week.today')}</span>}
            </div>
            <div className="day-blocks">
              {renderDay(d)}
              {onAdd && (
                <button type="button" className="add-block" onClick={() => onAdd(d)}>
                  <span aria-hidden="true">+</span> {t('week.addBlock')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
