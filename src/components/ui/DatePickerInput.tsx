import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Calendar as CalendarIcon, ChevronLeft, ChevronRight, X} from 'lucide-react';

interface DatePickerInputProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (dateStr: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function toDateStr(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const DatePickerInput: React.FC<DatePickerInputProps> = ({
  value,
  onChange,
  label,
  placeholder = 'Pilih tanggal',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const initialDate = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return new Date(y, m - 1, d);
    }
    return new Date();
  }, [value]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (open) {
      setViewYear(initialDate.getFullYear());
      setViewMonth(initialDate.getMonth());
    }
  }, [open, initialDate]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, [open]);

  const daysGrid = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{day: number | null; dateStr?: string}> = [];
    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({day: null});
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({day: d, dateStr: toDateStr(viewYear, viewMonth, d)});
    }
    return cells;
  }, [viewYear, viewMonth]);

  const today = new Date();
  const todayStr = toDateStr(today.getFullYear(), today.getMonth(), today.getDate());

  const formattedLabel = useMemo(() => {
    if (!value) return '';
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, [value]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {label && (
        <label className="mb-1.5 block text-xs font-medium text-[var(--cm-text-secondary)]">
          {label}
        </label>
      )}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-[42px] flex-1 items-center justify-between gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3.5 py-2 text-left text-sm text-[var(--cm-text-primary)] transition-colors hover:bg-[var(--cm-bg-hover)]"
        >
          <span
            className={
              formattedLabel
                ? 'text-[var(--cm-text-primary)]'
                : 'text-[var(--cm-text-secondary)]'
            }
          >
            {formattedLabel || placeholder}
          </span>
          <CalendarIcon className="h-4 w-4 shrink-0 text-[var(--cm-text-secondary)]" />
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Hapus tanggal"
            className="flex h-[42px] w-[42px] items-center justify-center rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="cm-animate-fade-in absolute left-0 z-50 mt-1.5 w-72 rounded-[var(--cm-radius-lg)] border border-[var(--cm-border)] bg-[var(--cm-bg-card)] p-3 shadow-[var(--cm-shadow-lg)]">
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Bulan sebelumnya"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-sm font-semibold text-[var(--cm-text-primary)]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Bulan berikutnya"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS.map((wd) => (
              <span
                key={wd}
                className="py-1 text-[11px] font-medium text-[var(--cm-text-secondary)]"
              >
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {daysGrid.map((cell, idx) => {
              if (!cell.day || !cell.dateStr) {
                return <div key={`empty_${idx}`} className="h-8" />;
              }
              const isSelected = cell.dateStr === value;
              const isToday = cell.dateStr === todayStr;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => {
                    onChange(cell.dateStr!);
                    setOpen(false);
                  }}
                  className={`tabular-nums flex h-8 w-full items-center justify-center rounded-lg text-xs transition-colors ${
                    isSelected
                      ? 'bg-[var(--cm-accent)] font-semibold text-[var(--cm-accent-contrast)]'
                      : isToday
                      ? 'border border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] font-semibold text-[var(--cm-accent-text)]'
                      : 'text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-[var(--cm-border-subtle)] pt-2">
            <button
              type="button"
              onClick={() => {
                onChange(todayStr);
                setOpen(false);
              }}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--cm-accent-text)] hover:bg-[var(--cm-accent-soft)]"
            >
              Hari ini
            </button>
            <button
              type="button"
              onClick={() => {
                const tmr = new Date(today);
                tmr.setDate(tmr.getDate() + 1);
                onChange(
                  toDateStr(tmr.getFullYear(), tmr.getMonth(), tmr.getDate())
                );
                setOpen(false);
              }}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
            >
              Besok
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
