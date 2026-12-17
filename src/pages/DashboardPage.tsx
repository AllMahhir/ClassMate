import React, {useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  Plus,
  Sparkles,
  User,
} from 'lucide-react';
import {AIScanScheduleModal} from '../components/modals/AIScanScheduleModal';
import {ClassFormModal} from '../components/modals/ClassFormModal';
import {NextScheduleWidget} from '../components/NextScheduleWidget';
import {CustomSelect} from '../components/ui/CustomSelect';
import {Button, Card, EmptyState} from '../components/ui/Primitives';
import {useClassMate} from '../context/ClassMateContext';
import type {NavTab} from '../types/classmate';
import {
  formatIndonesianDate,
  formatTodayDateString,
  getGreeting,
  getTodayDayName,
  timeToMinutes,
} from '../utils/scheduleUtils';

interface DashboardPageProps {
  onNavigate: (tab: NavTab, highlightId?: string) => void;
  onQuickCreateTask: () => void;
  onQuickCreateNote: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onQuickCreateTask,
  onQuickCreateNote,
}) => {
  const {
    classes,
    activeClass,
    selectClass,
    activeSchedules,
    activeTasks,
    activeNotes,
    activeEvents,
    now,
    updateTaskStatus,
  } = useClassMate();

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const greeting = getGreeting(now);
  const todayDay = getTodayDayName(now);
  const todayStr = formatTodayDateString(now);

  const todaySchedule = activeSchedules
    .filter((s) => todayDay !== null && s.day === todayDay)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const pendingTasks = activeTasks.filter((t) => t.status !== 'done');
  const completedTasks = activeTasks.filter((t) => t.status === 'done');
  const upcomingEvents = activeEvents
    .filter((e) => e.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date));

  const upcomingTasks = [...pendingTasks]
    .sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return b.updatedAt - a.updatedAt;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, 5);

  return (
    <div className="cm-animate-fade-in space-y-6">
      {/* Greeting & Quick Actions Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--cm-text-secondary)]">
            {now.toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
            {activeClass ? ` · Kelas Aktif: ${activeClass.name}` : ''}
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-[var(--cm-text-primary)] sm:text-3xl">
            {greeting}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {classes.length >= 1 && (
            <div className="min-w-[144px] lg:hidden">
              <CustomSelect
                value={activeClass?.id || ''}
                onChange={(val) => void selectClass(val)}
                options={classes.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </div>
          )}

          {activeClass ? (
            <>
              <Button variant="primary" size="sm" onClick={onQuickCreateTask}>
                <Plus className="h-4 w-4" />
                <span>Tambah Tugas</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={onQuickCreateNote}>
                <FileText className="h-4 w-4" />
                <span>Buat Catatan</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setClassModalOpen(true)}
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Kelas</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setScanOpen(true)}
              >
                <Sparkles className="h-4 w-4" />
                <span>Impor Jadwal AI</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Onboarding Banner when user has zero classes */}
      {classes.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title="Selamat datang di ClassMate — Mulai dengan Menambahkan Kelas"
            description="Belum ada kelas yang terdaftar. Anda dapat menambahkan kelas secara manual dengan format penamaan bebas (misalnya X.1, XII IPA 2, 7A, Grade 10, atau Kelas Reguler A) atau langsung mengimpor foto/PDF jadwal sekolah agar AI mendeteksi kelas Anda otomatis."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setClassModalOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Kelas Manual</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setScanOpen(true)}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Impor Jadwal (AI Scan)</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate('classes')}
                >
                  <span>Kelola Kelas</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          {/* Dominant Focal Widget: Jadwal Berikutnya + Overview Metrics */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <NextScheduleWidget onNavigate={(t) => onNavigate(t)} />
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              <Card className="flex flex-col justify-between p-4">
                <div className="flex items-center justify-between text-[var(--cm-text-secondary)]">
                  <span className="text-xs font-medium">Tugas Aktif</span>
                  <CheckSquare className="h-4 w-4 text-[var(--cm-accent-text)]" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tabular-nums text-[var(--cm-text-primary)]">
                  {pendingTasks.length}
                </div>
                <div className="mt-1 text-xs text-[var(--cm-text-secondary)]">
                  {activeClass?.name || 'Kelas aktif'}
                </div>
              </Card>

              <Card className="flex flex-col justify-between p-4">
                <div className="flex items-center justify-between text-[var(--cm-text-secondary)]">
                  <span className="text-xs font-medium">Tugas Selesai</span>
                  <CheckCircle2 className="h-4 w-4 text-[var(--cm-success)]" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tabular-nums text-[var(--cm-text-primary)]">
                  {completedTasks.length}
                </div>
                <div className="mt-1 text-xs text-[var(--cm-text-secondary)]">
                  Total terselesaikan
                </div>
              </Card>

              <Card className="flex flex-col justify-between p-4">
                <div className="flex items-center justify-between text-[var(--cm-text-secondary)]">
                  <span className="text-xs font-medium">Agenda Mendatang</span>
                  <Calendar className="h-4 w-4 text-[var(--cm-accent-text)]" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tabular-nums text-[var(--cm-text-primary)]">
                  {upcomingEvents.length}
                </div>
                <div className="mt-1 text-xs text-[var(--cm-text-secondary)]">
                  Ujian & agenda kelas
                </div>
              </Card>

              <Card className="flex flex-col justify-between p-4">
                <div className="flex items-center justify-between text-[var(--cm-text-secondary)]">
                  <span className="text-xs font-medium">Catatan</span>
                  <BookOpen className="h-4 w-4 text-[var(--cm-accent-text)]" />
                </div>
                <div className="mt-3 font-display text-2xl font-bold tabular-nums text-[var(--cm-text-primary)]">
                  {activeNotes.length}
                </div>
                <div className="mt-1 text-xs text-[var(--cm-text-secondary)]">
                  Tersimpan offline
                </div>
              </Card>
            </div>
          </div>

          {/* Today's Schedule & Upcoming Tasks */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Today's Schedule */}
            <Card className="p-5 lg:col-span-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[var(--cm-text-primary)]">
                    Jadwal Hari Ini
                  </h3>
                  <p className="text-xs text-[var(--cm-text-secondary)]">
                    {todayDay
                      ? `${todayDay} · ${activeClass?.name || ''}`
                      : 'Hari Minggu · Libur sekolah'}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate('schedule')}
                >
                  <span>Buka Jadwal</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>

              {todaySchedule.length === 0 ? (
                <EmptyState
                  icon={<Clock className="h-5 w-5" />}
                  title={
                    todayDay
                      ? 'Tidak ada pelajaran hari ini'
                      : 'Hari libur sekolah'
                  }
                  description={
                    todayDay
                      ? `Belum ada sesi pelajaran untuk hari ${todayDay} di ${activeClass?.name || 'kelas ini'}.`
                      : 'Nikmati akhir pekan atau tinjau tugas yang perlu disiapkan untuk Senin.'
                  }
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onNavigate('schedule')}
                    >
                      Lihat Jadwal Mingguan
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-[var(--cm-border-subtle)]">
                  {todaySchedule.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-sm font-semibold text-[var(--cm-text-primary)]">
                            {item.subjectName}
                          </span>
                          {item.isBreak && (
                            <span className="text-xs text-[var(--cm-text-secondary)]">
                              · Istirahat
                            </span>
                          )}
                          {item.isSpecialEvent && (
                            <span className="text-xs text-[var(--cm-accent-text)]">
                              · Kegiatan
                            </span>
                          )}
                        </div>
                        {(item.teacher || item.room) && (
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--cm-text-secondary)]">
                            {item.teacher && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {item.teacher}
                              </span>
                            )}
                            {item.room && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {item.room}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <span className="font-mono-tabular shrink-0 text-xs font-medium text-[var(--cm-text-secondary)]">
                        {item.startTime}–{item.endTime}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Upcoming Tasks */}
            <Card className="p-5 lg:col-span-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[var(--cm-text-primary)]">
                    Tugas Mendatang
                  </h3>
                  <p className="text-xs text-[var(--cm-text-secondary)]">
                    Prioritas tenggat terdekat · {activeClass?.name || ''}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate('tasks')}
                >
                  <span>Semua Tugas</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>

              {upcomingTasks.length === 0 ? (
                <EmptyState
                  icon={<CheckSquare className="h-5 w-5" />}
                  title="Belum ada tugas aktif"
                  description="Semua tugas selesai atau belum ada tugas yang ditambahkan untuk kelas ini."
                  action={
                    <Button variant="primary" size="sm" onClick={onQuickCreateTask}>
                      <Plus className="h-4 w-4" />
                      <span>Tambah Tugas</span>
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-[var(--cm-border-subtle)]">
                  {upcomingTasks.map((task) => {
                    const isOverdue = task.dueDate && task.dueDate < todayStr;
                    return (
                      <div
                        key={task.id}
                        className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            void updateTaskStatus(
                              task.id,
                              task.status === 'todo' ? 'in_progress' : 'done'
                            )
                          }
                          aria-label={`Tandai status ${task.title}`}
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--cm-border)] bg-[var(--cm-bg-input)] text-[var(--cm-accent-text)] transition-colors hover:border-[var(--cm-accent)]"
                        >
                          {task.status === 'in_progress' && (
                            <span className="h-2 w-2 rounded-xs bg-[var(--cm-accent)]" />
                          )}
                        </button>
                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() => onNavigate('tasks', task.id)}
                        >
                          <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {task.title}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--cm-text-secondary)]">
                            <span>{task.subjectName || 'Umum'}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {task.status === 'in_progress'
                                ? 'Sedang dikerjakan'
                                : 'Belum dikerjakan'}
                            </span>
                            {task.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    isOverdue
                                      ? 'font-medium text-[var(--cm-danger)]'
                                      : ''
                                  }
                                >
                                  {formatIndonesianDate(task.dueDate)}
                                  {task.dueTime ? ` ${task.dueTime}` : ''}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Quick Actions Strip */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[var(--cm-text-secondary)]">
                Akses Cepat
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={onQuickCreateTask}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Tugas</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={onQuickCreateNote}>
                  <FileText className="h-3.5 w-3.5" />
                  <span>Buat Catatan</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate('schedule')}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Buka Jadwal</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate('calendar')}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Buka Kalender</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate('classes')}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>Kelola Kelas</span>
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}

      <ClassFormModal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
      />
      <AIScanScheduleModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
      />
    </div>
  );
};
