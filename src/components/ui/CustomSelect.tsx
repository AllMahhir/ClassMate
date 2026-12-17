import React, {useEffect, useId, useRef, useState} from 'react';
import {Check, ChevronDown} from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  subtitle?: string;
  disabled?: boolean;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  label,
  disabled = false,
  className = '',
  id,
}) => {
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = `${controlId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value)
    )
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const idx = options.findIndex((o) => o.value === value);
    if (idx >= 0) setHighlightedIdx(idx);
  }, [value, options]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && listRef.current) {
      const el = listRef.current.children[highlightedIdx] as
        | HTMLElement
        | undefined;
      el?.scrollIntoView({block: 'nearest'});
    }
  }, [isOpen, highlightedIdx]);

  const selectByIndex = (idx: number) => {
    const opt = options[idx];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!isOpen) {
      if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp'
      ) {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => {
        let next = prev + 1;
        while (next < options.length && options[next]?.disabled) next += 1;
        return next < options.length ? next : prev;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => {
        let next = prev - 1;
        while (next >= 0 && options[next]?.disabled) next -= 1;
        return next >= 0 ? next : prev;
      });
    } else if (e.key === 'Home') {
      e.preventDefault();
      setHighlightedIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setHighlightedIdx(Math.max(0, options.length - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectByIndex(highlightedIdx);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label
          htmlFor={controlId}
          className="mb-1.5 block text-xs font-medium text-[var(--cm-text-secondary)]"
        >
          {label}
        </label>
      )}
      <button
        id={controlId}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-[var(--cm-radius-md)] border px-3.5 py-2 text-left text-sm transition-colors ${
          disabled
            ? 'cursor-not-allowed border-[var(--cm-border)] bg-[var(--cm-bg-input)] opacity-55'
            : isOpen
            ? 'border-[var(--cm-accent)] bg-[var(--cm-bg-input)] text-[var(--cm-text-primary)]'
            : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)] text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]'
        }`}
      >
        <span
          className={`truncate ${
            selectedOption
              ? 'text-[var(--cm-text-primary)]'
              : 'text-[var(--cm-text-secondary)]'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--cm-text-secondary)] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[var(--cm-accent-text)]' : ''
          }`}
        />
      </button>

      {isOpen && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          className="cm-animate-fade-in absolute z-50 mt-1.5 max-h-64 w-full overflow-auto rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-card)] p-1 shadow-[var(--cm-shadow-lg)]"
        >
          {options.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-[var(--cm-text-secondary)]">
              Tidak ada pilihan
            </li>
          ) : (
            options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIdx;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled}
                  onMouseEnter={() => !opt.disabled && setHighlightedIdx(idx)}
                  onClick={() => selectByIndex(idx)}
                  className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-[var(--cm-radius-sm)] px-3 py-2 text-sm transition-colors ${
                    opt.disabled
                      ? 'cursor-not-allowed opacity-45'
                      : isSelected
                      ? 'bg-[var(--cm-accent-soft)] font-medium text-[var(--cm-accent-text)]'
                      : isHighlighted
                      ? 'bg-[var(--cm-bg-hover)] text-[var(--cm-text-primary)]'
                      : 'text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{opt.label}</div>
                    {opt.subtitle && (
                      <div className="truncate text-xs text-[var(--cm-text-secondary)]">
                        {opt.subtitle}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
};
