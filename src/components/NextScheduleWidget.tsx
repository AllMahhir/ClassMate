import React from 'react';
import {ArrowRight, CalendarCheck2, Clock, MapPin, User} from 'lucide-react';
import {useClassMate} from '../context/ClassMateContext';
import type {NavTab} from '../types/classmate';
import {computeNextSchedule} from '../utils/scheduleUtils';
import {Button, Card} from './ui/Primitives';

interface NextScheduleWidgetProps {
  onNavigate: (tab: NavTab) => void;
}

export const NextScheduleWidget: React.FC<NextScheduleWidgetProps> = ({
  onNavigate,
}) => {
  const {schedules, activeClass, now} = useClassMate();
  const result = computeNextSchedule(
    schedules,
    activeClass?.id || '',
    activeClass?.name || '',
    now
  );

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--cm-accent-text)]">
            {activeClass
              ? `Jadwal Berikutnya · ${activeClass.name}`
              : 'Jadwal Berikutnya'}
          </p>
          <p className="mt-0.5 font-mono-tabular text-xs text-[var(--cm-text-secondary)]">
            {now.toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}{' '}
            ·{' '}
            {now.toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(activeClass ? 'schedule' : 'classes')}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
        >
          <span>{activeClass ? 'Lihat semua' : 'Kelola Kelas'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {!activeClass ? (
        <div className="mt-4 flex flex-col gap-3 rounded-[var(--cm-radius-md)] border border-dashed border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--cm-text-primary)]">
              Belum ada kelas aktif
            </p>
            <p className="mt-0.5 text-xs text-[var(--cm-text-secondary)]">
              Tambahkan kelas secara manual atau impor jadwal sekolah lewat AI Scan.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onNavigate('classes')}
          >
            Tambah Kelas
          </Button>
        </div>
      ) : (
        result.status === 'no_schedule' && (
          <div className="mt-4 flex flex-col gap-3 rounded-[var(--cm-radius-md)] border border-dashed border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-[var(--cm-text-primary)]">
                Belum ada jadwal untuk {activeClass.name}
              </p>
              <p className="mt-0.5 text-xs text-[var(--cm-text-secondary)]">
                Tambahkan jadwal manual atau pindai foto/PDF jadwal lewat Settings → Perbarui Jadwal.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onNavigate('schedule')}
            >
              Atur Jadwal
            </Button>
          </div>
        )
      )}

      {result.status === 'ongoing' && result.currentItem && (
        <div className="mt-4 space-y-3">
          <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-accent)]/40 bg-[var(--cm-accent-soft)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--cm-accent-text)]">
                Sedang berlangsung · sisa {result.minutesRemaining} menit
              </span>
              <span className="font-mono-tabular text-xs font-medium text-[var(--cm-text-primary)]">
                {result.currentItem.startTime} – {result.currentItem.endTime}
              </span>
            </div>
            <h3 className="mt-1.5 font-display text-lg font-bold text-[var(--cm-text-primary)]">
              {result.currentItem.subjectName}
            </h3>
            {(result.currentItem.teacher || result.currentItem.room) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--cm-text-secondary)]">
                {result.currentItem.teacher && (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5" />
                    {result.currentItem.teacher}
                  </span>
                )}
                {result.currentItem.room && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {result.currentItem.room}
                  </span>
                )}
              </div>
            )}
          </div>

          {result.nextItem ? (
            <div className="flex items-center justify-between gap-3 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/45 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <span className="text-[var(--cm-text-secondary)]">
                  Berikutnya ({result.minutesUntil} mnt lagi):{' '}
                </span>
                <span className="font-semibold text-[var(--cm-text-primary)]">
                  {result.nextItem.subjectName}
                </span>
                {result.nextItem.room && (
                  <span className="text-[var(--cm-text-secondary)]">
                    {' '}
                    · {result.nextItem.room}
                  </span>
                )}
              </div>
              <span className="font-mono-tabular shrink-0 font-medium text-[var(--cm-text-primary)]">
                {result.nextItem.startTime}
              </span>
            </div>
          ) : (
            <p className="text-xs text-[var(--cm-text-secondary)]">
              Ini adalah pelajaran terakhir hari ini.
            </p>
          )}
        </div>
      )}

      {result.status === 'upcoming_today' && result.nextItem && (
        <div className="mt-4 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cm-accent-text)]">
              <Clock className="h-3.5 w-3.5" />
              Mulai dalam {result.minutesUntil} menit
            </span>
            <span className="font-mono-tabular text-xs font-medium text-[var(--cm-text-primary)]">
              {result.nextItem.startTime} – {result.nextItem.endTime}
            </span>
          </div>
          <h3 className="mt-1.5 font-display text-lg font-bold text-[var(--cm-text-primary)]">
            {result.nextItem.subjectName}
          </h3>
          {(result.nextItem.teacher || result.nextItem.room) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--cm-text-secondary)]">
              {result.nextItem.teacher && (
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" />
                  {result.nextItem.teacher}
                </span>
              )}
              {result.nextItem.room && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {result.nextItem.room}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {(result.status === 'finished_today' || result.status === 'holiday') && (
        <div className="mt-4 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/45 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--cm-success)]">
            <CalendarCheck2 className="h-4 w-4" />
            <span>
              {result.status === 'holiday'
                ? 'Tidak ada pelajaran terjadwal hari ini'
                : 'Semua pelajaran hari ini sudah selesai'}
            </span>
          </div>
          {result.nextItem && result.nextDayName && (
            <div className="mt-2.5 border-t border-[var(--cm-border-subtle)] pt-2.5">
              <p className="text-xs text-[var(--cm-text-secondary)]">
                Jadwal terdekat ({result.nextDayName},{' '}
                <span className="font-mono-tabular">
                  {result.nextItem.startTime}–{result.nextItem.endTime}
                </span>
                ):
              </p>
              <p className="mt-0.5 font-display text-sm font-semibold text-[var(--cm-text-primary)]">
                {result.nextItem.subjectName}
                {result.nextItem.teacher ? ` · ${result.nextItem.teacher}` : ''}
              </p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
