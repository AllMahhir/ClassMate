import React, {useEffect} from 'react';
import {X} from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 rounded-[var(--cm-radius-md)] transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variants = {
    primary:
      'bg-[var(--cm-accent)] text-[var(--cm-accent-contrast)] hover:bg-[var(--cm-accent-hover)] shadow-[var(--cm-shadow-sm)]',
    secondary:
      'bg-[var(--cm-bg-input)] text-[var(--cm-text-primary)] border border-[var(--cm-border)] hover:bg-[var(--cm-bg-hover)]',
    ghost:
      'bg-transparent text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]',
    danger:
      'bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] border border-[var(--cm-danger)]/25 hover:bg-[var(--cm-danger)] hover:text-white',
  };

  const sizes = {
    sm: 'min-h-[36px] px-3 py-1.5 text-xs',
    md: 'min-h-[42px] px-4 py-2 text-sm',
    lg: 'min-h-[46px] px-5 py-2.5 text-sm',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  className = '',
  id,
  ...props
}) => {
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium text-[var(--cm-text-secondary)]"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`min-h-[42px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3.5 py-2 text-sm text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] transition-colors focus:border-[var(--cm-accent)] focus:outline-none ${className}`}
        {...props}
      />
      {error && (
        <p className="mt-1 text-xs text-[var(--cm-danger)]">{error}</p>
      )}
    </div>
  );
};

interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea: React.FC<TextareaProps> = ({
  label,
  error,
  className = '',
  id,
  ...props
}) => {
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium text-[var(--cm-text-secondary)]"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3.5 py-2.5 text-sm text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] transition-colors focus:border-[var(--cm-accent)] focus:outline-none ${className}`}
        {...props}
      />
      {error && (
        <p className="mt-1 text-xs text-[var(--cm-danger)]">{error}</p>
      )}
    </div>
  );
};

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({children, className = ''}) => {
  return (
    <div
      className={`rounded-[var(--cm-radius-lg)] border border-[var(--cm-border)] bg-[var(--cm-bg-card)] shadow-[var(--cm-shadow-sm)] ${className}`}
    >
      {children}
    </div>
  );
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'lg',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl',
    '2xl': 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`cm-animate-modal-in flex max-h-[92vh] w-full flex-col rounded-t-[var(--cm-radius-xl)] border border-[var(--cm-border)] bg-[var(--cm-bg-card)] shadow-[var(--cm-shadow-lg)] sm:rounded-[var(--cm-radius-xl)] ${widths[maxWidth]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cm-border-subtle)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[var(--cm-text-primary)] sm:text-lg">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--cm-text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--cm-border-subtle)] px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--cm-radius-lg)] border border-dashed border-[var(--cm-border)] bg-[var(--cm-bg-card)] px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--cm-accent-soft)] text-[var(--cm-accent-text)]">
        {icon}
      </div>
      <h3 className="font-display text-sm font-semibold text-[var(--cm-text-primary)]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--cm-text-secondary)]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};

export const LoadingSkeleton: React.FC<{rows?: number}> = ({rows = 4}) => {
  return (
    <div className="space-y-3">
      {Array.from({length: rows}).map((_, idx) => (
        <div
          key={idx}
          className="h-16 w-full animate-pulse rounded-[var(--cm-radius-md)] border border-[var(--cm-border-subtle)] bg-[var(--cm-bg-input)]/70"
        />
      ))}
    </div>
  );
};
