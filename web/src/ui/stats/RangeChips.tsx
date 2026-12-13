import { CHART_RANGES, type ChartRange } from '../../domain/chartRange';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';

interface RangeChipsProps {
  range: ChartRange;
  onPick: (range: ChartRange) => void;
}

/** The shared time range chips (1M, 3M, 6M, 1Y, All). */
export function RangeChips({ range, onPick }: RangeChipsProps) {
  return (
    <LogChipRow>
      {CHART_RANGES.map((r) => (
        <LogChip key={r.id} text={r.label} selected={r.id === range} onClick={() => onPick(r.id)} />
      ))}
    </LogChipRow>
  );
}
