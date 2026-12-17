import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  GraduationCap,
  Search,
  X,
} from 'lucide-react';
import {useClassMate} from '../context/ClassMateContext';
import type {NavTab} from '../types/classmate';
import {formatIndonesianDate} from '../utils/scheduleUtils';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab, highlightId?: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  onNavigate,
}) => {
  const {
    allClasses,
    activeClass,
    selectClass,
    activeTasks,
    activeNotes,
    activeSubjects,
    activeEvents,
    activeSchedules,
  } = useClassMate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) {
      return {
        classes: allClasses.slice(0, 3),
        tasks: activeTasks.slice(0, 3),
        notes: activeNotes.slice(0, 3),
        subjects: activeSubjects.slice(0, 3),
        events: activeEvents.slice(0, 3),
        schedules: [] as typeof activeSchedules,
      };
    }

    return {
      classes: allClasses
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.academicYear || '').toLowerCase().includes(q) ||
            (c.description || '').toLowerCase().includes(q)
        )
        .slice(0, 6),
      tasks: activeTasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q) ||
            (t.subjectName || '').toLowerCase().includes(q)
        )
        .slice(0, 8),
      notes: activeNotes
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q)
        )
        .slice(0, 8),
      subjects: activeSubjects
        .filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.teacher || '').toLowerCase().includes(q) ||
            (s.code || '').toLowerCase().includes(q)
        )
        .slice(0, 8),
      events: activeEvents
        .filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            (e.description || '').toLowerCase().includes(q) ||
            (e.subjectName || '').toLowerCase().includes(q)
        )
        .slice(0, 8),
      schedules: activeSchedules
        .filter(
          (s) =>
            s.subjectName.toLowerCase().includes(q) ||
            (s.teacher || '').toLowerCase().includes(q) ||
            (s.room || '').toLowerCase().includes(q)
        )
        .slice(0, 6),
    };
  }, [
    q,
    allClasses,
    activeTasks,
    activeNotes,
    activeSubjects,
    activeEvents,
    activeSchedules,
  ]);

  const totalCount =
    results.classes.length +
    results.tasks.length +
    results.notes.length +
    results.subjects.length +
    results.events.length +
    results.schedules.length;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-12 backdrop-blur-[2px] sm:pt-20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian global"
    >
      <div className="cm-animate-modal-in w-full max-w-xl overflow-hidden rounded-[var(--cm-radius-xl)] border border-[var(--cm-border)] bg-[var(--cm-bg-card)] shadow-[var(--cm-shadow-lg)]">
        <div className="flex items-center gap-3 border-b border-[var(--cm-border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--cm-text-secondary)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tugas, catatan, mata pelajaran, atau agenda..."
            className="w-full bg-transparent text-sm text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Bersihkan pencarian"
              className="rounded-md p-1 text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden rounded border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--cm-text-secondary)] sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3">
          {totalCount === 0 ? (
            <div className="py-10 text-center">
              <Search className="mx-auto mb-2 h-8 w-8 text-[var(--cm-text-muted)]" />
              <p className="text-sm font-medium text-[var(--cm-text-primary)]">
                Tidak ditemukan hasil
              </p>
              <p className="mt-1 text-xs text-[var(--cm-text-secondary)]">
                {q
                  ? `Tidak ada data lokal yang cocok dengan "${query}".`
                  : 'Mulai ketik untuk mencari di seluruh data lokal Anda.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {results.classes.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-xs font-medium text-[var(--cm-text-secondary)]">
                    Kelas
                  </div>
                  <div className="space-y-1">
                    {results.classes.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          if (cls.isActive !== false) {
                            void selectClass(cls.id);
                          }
                          onNavigate(cls.isActive === false ? 'classes' : 'dashboard');
                          onClose();
                        }}
                        className="flex w-full items-center gap-3 rounded-[var(--cm-radius-md)] px-3 py-2 text-left transition-colors hover:bg-[var(--cm-bg-hover)]"
                      >
                        <GraduationCap className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {cls.name}
                          </div>
                          <div className="truncate text-xs text-[var(--cm-text-secondary)]">
                            {activeClass?.id === cls.id
                              ? 'Kelas aktif saat ini'
                              : cls.isActive === false
                              ? 'Nonaktif · klik untuk kelola'
                              : cls.academicYear || 'Klik untuk beralih ke kelas ini'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {results.tasks.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-xs font-medium text-[var(--cm-text-secondary)]">
                    Tugas
                  </div>
                  <div className="space-y-1">
                    {results.tasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onNavigate('tasks', t.id);
                          onClose();
                        }}
                        className="flex w-full items-center gap-3 rounded-[var(--cm-radius-md)] px-3 py-2 text-left transition-colors hover:bg-[var(--cm-bg-hover)]"
                      >
                        <CheckSquare className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {t.title}
                          </div>
                          <div className="truncate text-xs text-[var(--cm-text-secondary)]">
                            {t.subjectName || 'Umum'}
                            {t.dueDate
                              ? ` · ${formatIndonesianDate(t.dueDate)}`
                              : ''}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.notes.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-xs font-medium text-[var(--cm-text-secondary)]">
                    Catatan
                  </div>
                  <div className="space-y-1">
                    {results.notes.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onNavigate('notes', n.id);
                          onClose();
                        }}
                        className="flex w-full items-center gap-3 rounded-[var(--cm-radius-md)] px-3 py-2 text-left transition-colors hover:bg-[var(--cm-bg-hover)]"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {n.title || 'Catatan tanpa judul'}
                          </div>
                          <div className="truncate text-xs text-[var(--cm-text-secondary)]">
                            {n.content.slice(0, 80) || 'Catatan kosong'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.subjects.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-xs font-medium text-[var(--cm-text-secondary)]">
                    Mata Pelajaran
                  </div>
                  <div className="space-y-1">
                    {results.subjects.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onNavigate('subjects', s.id);
                          onClose();
                        }}
                        className="flex w-full items-center gap-3 rounded-[var(--cm-radius-md)] px-3 py-2 text-left transition-colors hover:bg-[var(--cm-bg-hover)]"
                      >
                        <BookOpen className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {s.name}
                          </div>
                          <div className="truncate text-xs text-[var(--cm-text-secondary)]">
                            {[s.code, s.teacher].filter(Boolean).join(' · ') ||
                              'Mata pelajaran'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.events.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-xs font-medium text-[var(--cm-text-secondary)]">
                    Agenda Kalender
                  </div>
                  <div className="space-y-1">
                    {results.events.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          onNavigate('calendar', ev.id);
                          onClose();
                        }}
                        className="flex w-full items-center gap-3 rounded-[var(--cm-radius-md)] px-3 py-2 text-left transition-colors hover:bg-[var(--cm-bg-hover)]"
                      >
                        <Calendar className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {ev.title}
                          </div>
                          <div className="truncate text-xs text-[var(--cm-text-secondary)]">
                            {formatIndonesianDate(ev.date)}
                            {ev.startTime ? ` · ${ev.startTime}` : ''}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.schedules.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-xs font-medium text-[var(--cm-text-secondary)]">
                    Jadwal {activeClass?.name || ''}
                  </div>
                  <div className="space-y-1">
                    {results.schedules.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          onNavigate('schedule', sc.id);
                          onClose();
                        }}
                        className="flex w-full items-center gap-3 rounded-[var(--cm-radius-md)] px-3 py-2 text-left transition-colors hover:bg-[var(--cm-bg-hover)]"
                      >
                        <Clock className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {sc.subjectName}
                          </div>
                          <div className="truncate text-xs text-[var(--cm-text-secondary)]">
                            {sc.day} · {sc.startTime}–{sc.endTime}
                            {sc.teacher ? ` · ${sc.teacher}` : ''}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
