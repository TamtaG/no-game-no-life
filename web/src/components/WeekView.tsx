import type { Block, Week } from '../api/types';
import { useI18n } from '../i18n/i18n';
import { BlockCard } from './BlockCard';
import { DayColumns } from './DayColumns';

export function WeekView(props: {
  week: Week;
  monday: string;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  today: number | null;
  onEditBlock: (block: Block) => void;
  onAddBlock: (weekday: number) => void;
}) {
  const { week, monday, onEditBlock } = props;
  const { t } = useI18n();
  const blocksOf = (d: number) => week.blocks.filter((b) => b.weekday === d);

  return (
    <DayColumns
      monday={monday}
      selectedDay={props.selectedDay}
      onSelectDay={props.onSelectDay}
      today={props.today}
      allDone={(d) => blocksOf(d).length > 0 && blocksOf(d).every((b) => b.done)}
      onAdd={props.onAddBlock}
      renderDay={(d) => {
        const blocks = blocksOf(d);
        return blocks.length === 0 ? (
          <p className="empty">{t('week.emptyDay')}</p>
        ) : (
          blocks.map((b) => <BlockCard key={b.id} block={b} monday={monday} onEdit={onEditBlock} />)
        );
      }}
    />
  );
}
