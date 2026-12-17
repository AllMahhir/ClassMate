import React from 'react';
import {AlertTriangle, CheckCircle2, Info, RotateCcw, X} from 'lucide-react';
import {useClassMate} from '../../context/ClassMateContext';

export const ToastContainer: React.FC = () => {
  const {toasts, dismissToast} = useClassMate();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:bottom-5"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--cm-success)]" />
          ) : toast.variant === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--cm-warning)]" />
          ) : toast.variant === 'danger' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--cm-danger)]" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
          );

        return (
          <div
            key={toast.id}
            className="cm-animate-fade-in pointer-events-auto flex items-start gap-3 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-card)] px-3.5 py-3 shadow-[var(--cm-shadow-lg)]"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--cm-text-primary)]">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[var(--cm-text-secondary)]">
                  {toast.description}
                </p>
              )}
              {toast.undoAction && (
                <button
                  type="button"
                  onClick={() => {
                    void toast.undoAction?.();
                    dismissToast(toast.id);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[var(--cm-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--cm-accent-text)] transition-colors hover:bg-[var(--cm-accent)] hover:text-[var(--cm-accent-contrast)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {toast.undoLabel || 'Urungkan'}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
