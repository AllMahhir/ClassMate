import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar as CalendarIcon,
  Edit2,
  GraduationCap,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {AIScanScheduleModal} from '../components/modals/AIScanScheduleModal';
import {ClassFormModal} from '../components/modals/ClassFormModal';
import {CustomSelect} from '../components/ui/CustomSelect';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Textarea,
} from '../components/ui/Primitives';
import {useClassMate} from '../context/ClassMateContext';
import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type NavTab,
  type ScheduleItem,
} from '../types/classmate';
import {
  findScheduleConflicts,
  getTodayDayName,
  timeToMinutes,
} from '../utils/scheduleUtils';

interface SchedulePageProps {
  onNavigate: (tab: NavTab) => void;
}

export const SchedulePage: React.FC<SchedulePageProps> = ({onNavigate}) => {
  const {
    classes,
    activeClass,
    selectClass,
    activeSchedules,
    activeSubjects,
    saveScheduleItem,
    deleteScheduleItem,
    pushToast,
  } = useClassMate();

  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(
    () => getTodayDayName() || 'Senin'
  );

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [day, setDay] = useState<DayOfWeek>('Senin');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('07:45');
  const [subjectName, setSubjectName] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [isBreak, setIsBreak] = useState(false);
  const [isSpecialEvent, setIsSpecialEvent] = useState(false);
  const [formError, setFormError] = useState('');

  const classSchedules = useMemo(
    () =>
      [...activeSchedules].sort(
        (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
      ),
    [activeSchedules]
  );

  const conflictsMap = useMemo(
    () => findScheduleConflicts(classSchedules),
    [classSchedules]
  );

  const dayItems = useMemo(
    () => classSchedules.filter((s) => s.day === selectedDay),
    [classSchedules, selectedDay]
  );

  const openCreate = (presetDay?: DayOfWeek) => {
    if (!activeClass) {
      setClassModalOpen(true);
      return;
    }
    setEditing(null);
    setDay(presetDay || selectedDay);
    setStartTime('07:00');
    setEndTime('07:45');
    setSelectedSubjectId('');
    setSubjectName('');
    setTeacher('');
    setRoom('');
    setNotes('');
    setIsBreak(false);
    setIsSpecialEvent(false);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item: ScheduleItem) => {
    setEditing(item);
    setDay(item.day);
    setStartTime(item.startTime);
    setEndTime(item.endTime);
    setSelectedSubjectId(item.subjectId || '');
    setSubjectName(item.subjectName);
    setTeacher(item.teacher || '');
    setRoom(item.room || '');
    setNotes(item.notes || '');
    setIsBreak(Boolean(item.isBreak));
    setIsSpecialEvent(Boolean(item.isSpecialEvent));
    setFormError('');
    setModalOpen(true);
  };

  const handleSubjectPick = (subjId: string) => {
    setSelectedSubjectId(subjId);
    const found = activeSubjects.find((s) => s.id === subjId);
    if (found) {
      setSubjectName(found.name);
      if (found.teacher && !teacher) {
        setTeacher(found.teacher);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    if (!subjectName.trim()) {
      setFormError('Nama mata pelajaran atau kegiatan wajib diisi.');
      return;
    }
    if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
      setFormError('Jam selesai harus lebih akhir dari jam mulai.');
      return;
    }

    await saveScheduleItem(
      {
        classId: activeClass.id,
        className: activeClass.name,
        day,
        startTime,
        endTime,
        subjectId: selectedSubjectId || undefined,
        subjectName,
        teacher,
        room,
        notes,
        isBreak,
        isSpecialEvent,
        needsReview: false,
        confidence: 'high',
      },
      editing?.id
    );
    pushToast({
      title: editing ? 'Jadwal diperbarui' : 'Jadwal ditambahkan',
      variant: 'success',
    });
    setModalOpen(false);
  };

  if (!activeClass) {
    return (
      <div className="cm-animate-fade-in space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Jadwal Pelajaran
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Tambahkan kelas atau impor dokumen jadwal sekolah untuk mulai menyusun jadwal pelajaran.
          </p>
        </div>

        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Belum ada kelas yang dipilih"
          description="Buat kelas pertama Anda secara manual atau pindai foto/PDF jadwal agar ClassMate mendeteksi nama kelas otomatis."
          action={
            <div className="flex flex-wrap justify-center gap-2">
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
            </div>
          }
        />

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
  }

  return (
    <div className="cm-animate-fade-in space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Jadwal Pelajaran · {activeClass.name}
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Jadwal terisolasi per kelas dan tersedia penuh saat offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {classes.length >= 1 && (
            <div className="min-w-[144px]">
              <CustomSelect
                value={activeClass.id}
                onChange={(val) => void selectClass(val)}
                options={classes.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </div>
          )}

          <div className="flex rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] p-1">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`rounded-[var(--cm-radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'daily'
                  ? 'bg-[var(--cm-bg-card)] text-[var(--cm-text-primary)] shadow-[var(--cm-shadow-sm)]'
                  : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)]'
              }`}
            >
              Harian
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`rounded-[var(--cm-radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'weekly'
                  ? 'bg-[var(--cm-bg-card)] text-[var(--cm-text-primary)] shadow-[var(--cm-shadow-sm)]'
                  : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)]'
              }`}
            >
              Mingguan
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('subjects')}
          >
            <BookOpen className="h-4 w-4" />
            <span>Mapel</span>
          </Button>

          <Button variant="primary" size="sm" onClick={() => openCreate()}>
            <Plus className="h-4 w-4" />
            <span>Tambah Pelajaran</span>
          </Button>
        </div>
      </div>

      {/* View Mode: Daily vs Weekly */}
      {viewMode === 'daily' ? (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {DAYS_OF_WEEK.map((d) => {
              const count = classSchedules.filter((s) => s.day === d).length;
              const active = selectedDay === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDay(d)}
                  className={`flex min-h-[40px] shrink-0 items-center gap-2 rounded-[var(--cm-radius-md)] border px-3.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] text-[var(--cm-accent-text)]'
                      : 'border-[var(--cm-border)] bg-[var(--cm-bg-card)] text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]'
                  }`}
                >
                  <span>{d}</span>
                  <span className="font-mono-tabular opacity-75">{count}</span>
                </button>
              );
            })}
          </div>

          {dayItems.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon className="h-5 w-5" />}
              title={`Belum ada jadwal hari ${selectedDay}`}
              description={`Tambahkan pelajaran manual untuk ${activeClass.name}, atau perbarui jadwal otomatis melalui AI Scan.`}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => openCreate(selectedDay)}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Pelajaran {selectedDay}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setScanOpen(true)}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Impor Jadwal AI</span>
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {dayItems.map((item) => {
                const conflictMsg = conflictsMap.get(item.id);
                return (
                  <Card
                    key={item.id}
                    className={`p-4 ${
                      item.isBreak ? 'bg-[var(--cm-bg-input)]/50' : ''
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="shrink-0 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 py-2 text-center">
                          <div className="font-mono-tabular text-xs font-semibold text-[var(--cm-text-primary)]">
                            {item.startTime}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[var(--cm-text-secondary)]">
                            {item.endTime}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-semibold text-[var(--cm-text-primary)]">
                              {item.subjectName}
                            </h3>
                            {item.isBreak && (
                              <span className="text-xs font-medium text-[var(--cm-text-secondary)]">
                                · Istirahat
                              </span>
                            )}
                            {item.isSpecialEvent && (
                              <span className="text-xs font-medium text-[var(--cm-accent-text)]">
                                · Kegiatan Sekolah
                              </span>
                            )}
                            {item.needsReview && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--cm-warning)]">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Perlu diperiksa
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--cm-text-secondary)]">
                            {item.teacher && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3.5 w-3.5" />
                                {item.teacher}
                              </span>
                            )}
                            {item.room && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {item.room}
                              </span>
                            )}
                          </div>

                          {item.notes && (
                            <p className="mt-1.5 text-xs text-[var(--cm-text-secondary)]">
                              {item.notes}
                            </p>
                          )}

                          {conflictMsg && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--cm-danger)]">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              {conflictMsg}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.subjectName}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteScheduleItem(item.id)}
                          aria-label={`Hapus ${item.subjectName}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-danger-soft)] hover:text-[var(--cm-danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : classSchedules.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="h-5 w-5" />}
          title={`Jadwal ${activeClass.name} masih kosong`}
          description="Tambahkan pelajaran secara manual atau gunakan fitur AI Scan untuk mengisi jadwal otomatis."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" size="sm" onClick={() => openCreate()}>
                <Plus className="h-4 w-4" />
                <span>Tambah Pelajaran</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setScanOpen(true)}
              >
                <Sparkles className="h-4 w-4" />
                <span>Impor Jadwal AI</span>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {DAYS_OF_WEEK.map((d) => {
            const items = classSchedules.filter((s) => s.day === d);
            return (
              <Card key={d} className="flex flex-col p-4">
                <div className="mb-3 flex items-center justify-between border-b border-[var(--cm-border-subtle)] pb-2.5">
                  <h3 className="font-display text-sm font-bold text-[var(--cm-text-primary)]">
                    {d}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openCreate(d)}
                    aria-label={`Tambah pelajaran hari ${d}`}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {items.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--cm-text-secondary)]">
                    Tidak ada jadwal
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--cm-border-subtle)]">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => openEdit(item)}
                        className="cursor-pointer py-2.5 first:pt-0 last:pb-0 hover:opacity-85"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-[var(--cm-text-primary)]">
                            {item.subjectName}
                          </span>
                          <span className="font-mono-tabular shrink-0 text-[11px] text-[var(--cm-text-secondary)]">
                            {item.startTime}–{item.endTime}
                          </span>
                        </div>
                        {(item.teacher || item.room) && (
                          <div className="mt-0.5 truncate text-xs text-[var(--cm-text-secondary)]">
                            {[item.teacher, item.room]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Add/Edit Schedule Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? `Edit Jadwal (${activeClass.name})`
            : `Tambah Jadwal (${activeClass.name})`
        }
        maxWidth="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="schedule-form" variant="primary">
              Simpan Jadwal
            </Button>
          </>
        }
      >
        <form id="schedule-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <CustomSelect
              label="Hari"
              value={day}
              onChange={(val) => setDay(val as DayOfWeek)}
              options={DAYS_OF_WEEK.map((d) => ({value: d, label: d}))}
            />
            <Input
              label="Jam Mulai"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Input
              label="Jam Selesai"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>

          {activeSubjects.length > 0 && (
            <CustomSelect
              label="Pilih dari Daftar Mata Pelajaran (opsional)"
              value={selectedSubjectId}
              onChange={handleSubjectPick}
              placeholder="Ketik manual atau pilih mapel..."
              options={[
                {value: '', label: 'Input manual'},
                ...activeSubjects.map((s) => ({
                  value: s.id,
                  label: s.name,
                  subtitle: s.teacher,
                })),
              ]}
            />
          )}

          <Input
            label="Nama Pelajaran / Kegiatan *"
            value={subjectName}
            onChange={(e) => {
              setSubjectName(e.target.value);
              setFormError('');
            }}
            placeholder="Contoh: Fisika"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Guru (opsional)"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
              placeholder="Nama guru"
            />
            <Input
              label="Ruang Kelas (opsional)"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Contoh: Lab IPA / R.12"
            />
          </div>

          <Textarea
            label="Catatan Khusus (opsional)"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Bawa jas lab atau buku paket"
          />

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--cm-text-primary)]">
              <input
                type="checkbox"
                checked={isBreak}
                onChange={(e) => {
                  setIsBreak(e.target.checked);
                  if (e.target.checked) setIsSpecialEvent(false);
                }}
                className="h-4 w-4 accent-[var(--cm-accent)]"
              />
              <span>Tandai sebagai Jam Istirahat</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--cm-text-primary)]">
              <input
                type="checkbox"
                checked={isSpecialEvent}
                onChange={(e) => {
                  setIsSpecialEvent(e.target.checked);
                  if (e.target.checked) setIsBreak(false);
                }}
                className="h-4 w-4 accent-[var(--cm-accent)]"
              />
              <span>Tandai sebagai Kegiatan Khusus Sekolah</span>
            </label>
          </div>

          {formError && (
            <p className="text-xs font-medium text-[var(--cm-danger)]">
              {formError}
            </p>
          )}
        </form>
      </Modal>

      <AIScanScheduleModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
      />
    </div>
  );
};
