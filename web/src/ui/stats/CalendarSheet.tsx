import type { WeekStart } from '../../db/types';
import { Sheet } from '../common/Sheet';
import { CalendarMonth } from './CalendarMonth';

interface CalendarSheetProps {
  open: boolean;
  title: string;
  /** Date whose month is shown first and that is marked as selected. */
  value: string;
  /** Latest pickable date; later days are disabled. */
  max: string;
  /** Date outlined as today; defaults to `max`. */
  today?: string;
  /** Earliest pickable date. */
  min?: string;
  /** Default 'MONDAY'. */
  weekStart?: WeekStart;
  /** Label of a button that picks `max`. */
  shortcut?: string;
  onPick: (date: string) => void;
  onClose: () => void;
}

/** Month calendar in a bottom sheet. It starts on the month of `value` on every open, because Sheet remounts its content. */
export function CalendarSheet({ open, title, onClose, ...month }: CalendarSheetProps) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <CalendarMonth {...month} onClose={onClose} />
    </Sheet>
  );
}
