import { X } from 'lucide-react';
import { formatDateBR } from '../utils/format';

export interface DateRange {
  start: string; // YYYY-MM-DD ('' = sem limite)
  end: string; // YYYY-MM-DD ('' = sem limite)
}

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  /** Shows a "Limpar" button that removes both limits. */
  allowClear?: boolean;
}

/** Human-readable description of a range, e.g. "25/11/2026 a 01/12/2026". */
export function describeRange({ start, end }: DateRange): string {
  if (start && end) {
    return start === end
      ? formatDateBR(start)
      : `${formatDateBR(start)} a ${formatDateBR(end)}`;
  }
  if (start) return `A partir de ${formatDateBR(start)}`;
  if (end) return `Até ${formatDateBR(end)}`;
  return 'Todo o período';
}

const inputClass =
  'px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';

export function DateRangeFilter({
  value,
  onChange,
  allowClear = false,
}: DateRangeFilterProps) {
  const handleStart = (start: string) => {
    // Keep the range valid: pushing start past end moves end along with it.
    const end = start && value.end && start > value.end ? start : value.end;
    onChange({ start, end });
  };

  const handleEnd = (end: string) => {
    const start =
      end && value.start && end < value.start ? end : value.start;
    onChange({ start, end });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <label className="flex items-center gap-1.5">
        <span className="font-medium">De</span>
        <input
          type="date"
          value={value.start}
          max={value.end || undefined}
          onChange={(e) => handleStart(e.target.value)}
          className={inputClass}
          aria-label="Data inicial"
        />
      </label>
      <label className="flex items-center gap-1.5">
        <span className="font-medium">até</span>
        <input
          type="date"
          value={value.end}
          min={value.start || undefined}
          onChange={(e) => handleEnd(e.target.value)}
          className={inputClass}
          aria-label="Data final"
        />
      </label>
      {allowClear && (value.start || value.end) && (
        <button
          type="button"
          onClick={() => onChange({ start: '', end: '' })}
          className="inline-flex items-center gap-1 px-2 py-1.5 font-medium text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          title="Remover filtro de data"
        >
          <X className="w-3.5 h-3.5" />
          Limpar
        </button>
      )}
    </div>
  );
}
