import React, {useMemo, useState} from 'react';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  GraduationCap,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import {ClassFormModal} from '../components/modals/ClassFormModal';
import {CustomSelect} from '../components/ui/CustomSelect';
import {DatePickerInput} from '../components/ui/DatePickerInput';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Textarea,
} from '../components/ui/Primitives';
import {useClassMate} from '../context/ClassMateContext';
import type {AcademicEvent, EventType, TaskItem} from '../types/classmate';
import {formatIndonesianDate, formatTodayDateString} from '../utils/scheduleUtils';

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

const EVENT_TYPE_LABELS: Record<EventType, string> = {
  exam: 'Ujian',
  agenda: 'Agenda Sekolah',
  activity: 'Kegiatan Akademik',
};

function toDateStr(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const CalendarPage: React.FC = () => {
  const {
    activeClass,
    activeEvents: events,
    activeTasks: tasks,
    saveEvent,
    deleteEvent,
    pushToast,
  } = useClassMate();
  const [classModalOpen, setClassModalOpen] = useState(false);

  const todayStr = formatTodayDateString();
  const initialDate = new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Add/Edit Event Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicEvent | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [type, setType] = useState<EventType>('agenda');
  const [subjectName, setSubjectName] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  // Detail modal
  const [detailEvent, setDetailEvent] = useState<AcademicEvent | null>(null);
  const [detailTask, setDetailTask] = useState<TaskItem | null>(null);

  const daysGrid = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{day: number | null; dateStr?: string}> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push({day: null});
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push({day: d, dateStr: toDateStr(viewYear, viewMonth, d)});
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Unified map of tasks + academic events per date (no duplication)
  const itemsByDate = useMemo(() => {
    const map = new Map<
      string,
      {events: AcademicEvent[]; tasks: TaskItem[]}
    >();
    const ensure = (d: string) => {
      if (!map.has(d)) map.set(d, {events: [], tasks: []});
      return map.get(d)!;
    };

    for (const ev of events) {
      if (ev.date) ensure(ev.date).events.push(ev);
    }
    for (const t of tasks) {
      if (t.dueDate) ensure(t.dueDate).tasks.push(t);
    }
    return map;
  }, [events, tasks]);

  const selectedDayData = itemsByDate.get(selectedDate) || {
    events: [],
    tasks: [],
  };

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthAgenda = useMemo(() => {
    const combined: Array<
      | {kind: 'event'; date: string; item: AcademicEvent}
      | {kind: 'task'; date: string; item: TaskItem}
    > = [];
    for (const ev of events) {
      if (ev.date.startsWith(monthPrefix)) {
        combined.push({kind: 'event', date: ev.date, item: ev});
      }
    }
    for (const t of tasks) {
      if (t.dueDate && t.dueDate.startsWith(monthPrefix)) {
        combined.push({kind: 'task', date: t.dueDate, item: t});
      }
    }
    return combined.sort((a, b) => a.date.localeCompare(b.date));
  }, [events, tasks, monthPrefix]);

  const openCreate = (presetDate?: string) => {
    if (!activeClass) {
      setClassModalOpen(true);
      return;
    }
    setEditing(null);
    setTitle('');
    setDate(presetDate || selectedDate);
    setStartTime('');
    setEndTime('');
    setType('agenda');
    setSubjectName('');
    setLocation('');
    setDescription('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (ev: AcademicEvent) => {
    setEditing(ev);
    setTitle(ev.title);
    setDate(ev.date);
    setStartTime(ev.startTime || '');
    setEndTime(ev.endTime || '');
    setType(ev.type);
    setSubjectName(ev.subjectName || '');
    setLocation(ev.location || '');
    setDescription(ev.description || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul agenda wajib diisi.');
      return;
    }
    if (!date) {
      setFormError('Tanggal wajib dipilih.');
      return;
    }
    await saveEvent(
      {
        title,
        date,
        startTime,
        endTime,
        type,
        subjectName,
        location,
        description,
      },
      editing?.id
    );
    pushToast({
      title: editing ? 'Agenda diperbarui' : 'Agenda ditambahkan',
      variant: 'success',
    });
    setModalOpen(false);
  };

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

  if (!activeClass) {
    return (
      <div className="cm-animate-fade-in space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Kalender Akademik
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Tambahkan kelas terlebih dahulu untuk mengelola agenda, ujian, dan deadline kelas Anda.
          </p>
        </div>

        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Belum ada kelas aktif"
          description="Buat kelas pertama Anda agar jadwal ujian dan agenda akademik tersimpan khusus untuk kelas tersebut."
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => setClassModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Kelas</span>
            </Button>
          }
        />

        <ClassFormModal
          open={classModalOpen}
          onClose={() => setClassModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="cm-animate-fade-in space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Kalender Akademik · {activeClass.name}
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Menampilkan ujian, agenda sekolah, dan deadline tugas khusus untuk {activeClass.name}.
          </p>
        </div>

        <Button variant="primary" onClick={() => openCreate()}>
          <Plus className="h-4 w-4" />
          <span>Tambah Agenda</span>
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Monthly Calendar Grid */}
        <Card className="p-4 sm:p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[var(--cm-text-primary)]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </h3>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const now = new Date();
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                  setSelectedDate(todayStr);
                }}
              >
                Hari ini
              </Button>
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Bulan sebelumnya"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)] text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Bulan berikutnya"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)] text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mb-2 grid grid-cols-7 text-center">
            {WEEKDAYS.map((w) => (
              <span
                key={w}
                className="py-1 text-xs font-medium text-[var(--cm-text-secondary)]"
              >
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {daysGrid.map((cell, idx) => {
              if (!cell.day || !cell.dateStr) {
                return <div key={`empty_${idx}`} className="h-14 sm:h-16" />;
              }
              const data = itemsByDate.get(cell.dateStr);
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;
              const totalItems =
                (data?.events.length || 0) + (data?.tasks.length || 0);

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr!)}
                  className={`flex h-14 flex-col items-center justify-between rounded-[var(--cm-radius-md)] border p-1.5 transition-colors sm:h-16 ${
                    isSelected
                      ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]'
                      : isToday
                      ? 'border-[var(--cm-accent)]/50 bg-[var(--cm-bg-input)]/70'
                      : 'border-transparent hover:border-[var(--cm-border)] hover:bg-[var(--cm-bg-hover)]'
                  }`}
                >
                  <span
                    className={`tabular-nums text-xs font-semibold ${
                      isSelected
                        ? 'text-[var(--cm-accent-text)]'
                        : 'text-[var(--cm-text-primary)]'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {totalItems > 0 && (
                    <span className="font-mono-tabular text-[10px] font-medium text-[var(--cm-accent-text)]">
                      {totalItems} item
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Selected Day + Month Agenda List */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[var(--cm-text-primary)]">
                  {formatIndonesianDate(selectedDate)}
                </h3>
                <p className="text-xs text-[var(--cm-text-secondary)]">
                  Agenda & deadline pada tanggal ini
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openCreate(selectedDate)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agenda</span>
              </Button>
            </div>

            {selectedDayData.events.length === 0 &&
            selectedDayData.tasks.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--cm-text-secondary)]">
                Tidak ada agenda atau deadline tugas pada tanggal ini.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayData.events.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => setDetailEvent(ev)}
                    className="flex cursor-pointer items-start justify-between gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/45 p-3 hover:bg-[var(--cm-bg-hover)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--cm-accent-text)]">
                        {EVENT_TYPE_LABELS[ev.type]}
                        {ev.startTime ? ` · ${ev.startTime}` : ''}
                      </div>
                      <div className="truncate text-sm font-semibold text-[var(--cm-text-primary)]">
                        {ev.title}
                      </div>
                    </div>
                  </div>
                ))}

                {selectedDayData.tasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setDetailTask(t)}
                    className="flex cursor-pointer items-start justify-between gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/45 p-3 hover:bg-[var(--cm-bg-hover)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--cm-text-secondary)]">
                        Deadline Tugas · {t.subjectName || 'Umum'}
                      </div>
                      <div className="truncate text-sm font-semibold text-[var(--cm-text-primary)]">
                        {t.title}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-3 font-display text-sm font-bold text-[var(--cm-text-primary)]">
              Agenda Bulan {MONTH_NAMES[viewMonth]}
            </h3>
            {monthAgenda.length === 0 ? (
              <EmptyState
                icon={<CalendarIcon className="h-5 w-5" />}
                title="Belum ada agenda bulan ini"
                description="Tambahkan jadwal ujian, agenda sekolah, atau deadline tugas untuk melihat ringkasan bulanan."
              />
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {monthAgenda.map((entry) => (
                  <button
                    key={`${entry.kind}_${entry.item.id}`}
                    type="button"
                    onClick={() =>
                      entry.kind === 'event'
                        ? setDetailEvent(entry.item)
                        : setDetailTask(entry.item)
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-[var(--cm-radius-md)] border border-[var(--cm-border-subtle)] bg-[var(--cm-bg-input)]/40 px-3 py-2 text-left hover:bg-[var(--cm-bg-hover)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {entry.kind === 'event' ? (
                        <CalendarIcon className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
                      ) : (
                        <CheckSquare className="h-4 w-4 shrink-0 text-[var(--cm-text-secondary)]" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                          {entry.item.title}
                        </div>
                        <div className="text-xs text-[var(--cm-text-secondary)]">
                          {entry.kind === 'event'
                            ? EVENT_TYPE_LABELS[entry.item.type]
                            : 'Deadline Tugas'}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-xs text-[var(--cm-text-secondary)]">
                      {entry.date.slice(8, 10)} {MONTH_NAMES[viewMonth].slice(0, 3)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Add/Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Agenda' : 'Tambah Agenda Akademik'}
        maxWidth="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="event-form" variant="primary">
              Simpan Agenda
            </Button>
          </>
        }
      >
        <form id="event-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Judul Agenda *"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setFormError('');
            }}
            placeholder="Contoh: UTS Matematika"
            error={formError}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <DatePickerInput label="Tanggal *" value={date} onChange={setDate} />
            <CustomSelect
              label="Jenis Agenda"
              value={type}
              onChange={(val) => setType(val as EventType)}
              options={[
                {value: 'exam', label: 'Ujian'},
                {value: 'agenda', label: 'Agenda Sekolah'},
                {value: 'activity', label: 'Kegiatan Akademik'},
              ]}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Jam Mulai (opsional)"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Input
              label="Jam Selesai (opsional)"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Mata Pelajaran (opsional)"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="Contoh: Matematika"
            />
            <Input
              label="Lokasi / Ruang (opsional)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Contoh: Aula / R.05"
            />
          </div>
          <Textarea
            label="Keterangan"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Materi ujian atau perlengkapan yang perlu dibawa..."
          />
        </form>
      </Modal>

      {/* Detail Event Modal */}
      <Modal
        open={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        title={detailEvent?.title || 'Detail Agenda'}
        subtitle={
          detailEvent
            ? `${EVENT_TYPE_LABELS[detailEvent.type]} · ${formatIndonesianDate(
                detailEvent.date
              )}`
            : undefined
        }
        maxWidth="md"
        footer={
          detailEvent && (
            <>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  const id = detailEvent.id;
                  setDetailEvent(null);
                  void deleteEvent(id);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const ev = detailEvent;
                  setDetailEvent(null);
                  openEdit(ev);
                }}
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
            </>
          )
        }
      >
        {detailEvent && (
          <div className="space-y-3 text-sm text-[var(--cm-text-primary)]">
            {detailEvent.startTime && (
              <div className="flex items-center gap-2 text-xs text-[var(--cm-text-secondary)]">
                <Clock className="h-4 w-4" />
                <span>
                  {detailEvent.startTime}
                  {detailEvent.endTime ? ` – ${detailEvent.endTime}` : ''}
                </span>
              </div>
            )}
            {detailEvent.location && (
              <div className="flex items-center gap-2 text-xs text-[var(--cm-text-secondary)]">
                <MapPin className="h-4 w-4" />
                <span>{detailEvent.location}</span>
              </div>
            )}
            {detailEvent.subjectName && (
              <div className="text-xs text-[var(--cm-text-secondary)]">
                Mata Pelajaran: {detailEvent.subjectName}
              </div>
            )}
            {detailEvent.description && (
              <p className="whitespace-pre-line rounded-lg bg-[var(--cm-bg-input)]/50 p-3 text-xs leading-relaxed">
                {detailEvent.description}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Detail Task Modal */}
      <Modal
        open={Boolean(detailTask)}
        onClose={() => setDetailTask(null)}
        title={detailTask?.title || 'Detail Tugas'}
        subtitle={
          detailTask?.dueDate
            ? `Deadline: ${formatIndonesianDate(detailTask.dueDate)}${
                detailTask.dueTime ? ` ${detailTask.dueTime}` : ''
              }`
            : undefined
        }
        maxWidth="sm"
        footer={
          <Button variant="primary" onClick={() => setDetailTask(null)}>
            Tutup
          </Button>
        }
      >
        {detailTask && (
          <div className="space-y-2 text-xs text-[var(--cm-text-secondary)]">
            <div>Mata Pelajaran: {detailTask.subjectName || 'Umum'}</div>
            <div>
              Status:{' '}
              {detailTask.status === 'done'
                ? 'Selesai'
                : detailTask.status === 'in_progress'
                ? 'Sedang dikerjakan'
                : 'Belum dikerjakan'}
            </div>
            {detailTask.description && (
              <p className="mt-2 whitespace-pre-line rounded-lg bg-[var(--cm-bg-input)]/50 p-3 text-[var(--cm-text-primary)]">
                {detailTask.description}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
