import type { Week } from '../api/types';
import { addDays, addWeeks, currentMonday } from '../lib/dates';
import { useI18n } from '../i18n/i18n';

export function WeekNav(props: {
  monday: string;
  week: Week | undefined;
  onChange: (m: string) => void;
  onOpenTemplate: () => void;
  onSaveAsTemplate: () => void;
}) {
  const { monday, week, onChange } = props;
  const { t, dayMonth } = useI18n();
  const isThisWeek = monday === currentMonday();
  const range = `${dayMonth(addDays(monday, 0))} – ${dayMonth(addDays(monday, 6))}`;
  const available = week?.blocks.reduce((sum, b) => sum + b.xp, 0) ?? 0;
  const earned = week?.blocks.reduce((sum, b) => sum + (b.done ? b.xp : 0), 0) ?? 0;

  return (
    <nav className="week-nav" aria-label={range}>
      <div className="week-nav-buttons">
        <button type="button" className="icon-button" onClick={() => onChange(addWeeks(monday, -1))} aria-label={t('week.prev')}>
          ‹
        </button>
        <button type="button" className="chip-button" onClick={() => onChange(currentMonday())} disabled={isThisWeek}>
          {t('week.this')}
        </button>
        <button type="button" className="icon-button" onClick={() => onChange(addWeeks(monday, 1))} aria-label={t('week.next')}>
          ›
        </button>
      </div>
      <h1 className="week-range">{range}</h1>
      {week && available > 0 && (
        <div className="week-earned tabular">
          <div className="mini-bar">
            <div className="mini-bar-fill" style={{ transform: `scaleX(${earned / available})` }} />
          </div>
          {t('week.earnedOfAvailable', { earned, available })}
        </div>
      )}
      <div className="week-actions">
        <button type="button" className="chip-button" onClick={props.onOpenTemplate}>
          {t('week.normalWeek')}
        </button>
        <button type="button" className="chip-button" onClick={props.onSaveAsTemplate} disabled={!week || week.blocks.length === 0}>
          {t('week.saveAsNormal')}
        </button>
      </div>
    </nav>
  );
}
