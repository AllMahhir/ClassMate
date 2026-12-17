import React, {useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Edit2,
  FileText,
  GraduationCap,
  Paperclip,
  Plus,
  Search,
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
import type {TaskItem, TaskStatus} from '../types/classmate';
import {formatBytes, formatIndonesianDate, formatTodayDateString} from '../utils/scheduleUtils';

interface TasksPageProps {
  openCreateTrigger?: number;
  highlightId?: string;
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'Belum dikerjakan',
  in_progress: 'Sedang dikerjakan',
  done: 'Selesai',
};

export const TasksPage: React.FC<TasksPageProps> = ({
  openCreateTrigger,
  highlightId,
}) => {
  const {
    activeClass,
    activeTasks: tasks,
    activeSubjects: subjects,
    attachments,
    saveTask,
    updateTaskStatus,
    deleteTask,
    addAttachment,
    openAttachment,
    pushToast,
  } = useClassMate();
  const [classModalOpen, setClassModalOpen] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [pendingAttachmentIds, setPendingAttachmentIds] = useState<string[]>([]);
  const [uploadingAtt, setUploadingAtt] = useState(false);
  const [formError, setFormError] = useState('');

  const todayStr = formatTodayDateString();

  const openCreate = () => {
    if (!activeClass) {
      setClassModalOpen(true);
      return;
    }
    setEditing(null);
    setTitle('');
    setSubjectId('');
    setSubjectName('');
    setDescription('');
    setDueDate('');
    setDueTime('');
    setStatus('todo');
    setPendingAttachmentIds([]);
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0 && activeClass) {
      openCreate();
    }
  }, [openCreateTrigger, activeClass]);

  const openEdit = (task: TaskItem) => {
    setEditing(task);
    setTitle(task.title);
    setSubjectId(task.subjectId || '');
    setSubjectName(task.subjectName || '');
    setDescription(task.description || '');
    setDueDate(task.dueDate || '');
    setDueTime(task.dueTime || '');
    setStatus(task.status);
    setPendingAttachmentIds(task.attachmentIds || []);
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (highlightId) {
      const target = tasks.find((t) => t.id === highlightId);
      if (target) openEdit(target);
    }
  }, [highlightId, tasks]);

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (
          subjectFilter !== 'all' &&
          t.subjectId !== subjectFilter &&
          t.subjectName !== subjectFilter
        )
          return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            t.title.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q) ||
            (t.subjectName || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'done' && b.status !== 'done') return 1;
        if (a.status !== 'done' && b.status === 'done') return -1;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [tasks, statusFilter, subjectFilter, search]);

  const handleAttachmentUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingAtt(true);
    try {
      const parentId = editing?.id || `draft_${Date.now()}`;
      const newIds: string[] = [];
      for (const file of Array.from(files)) {
        const meta = await addAttachment(file, parentId, 'task');
        newIds.push(meta.id);
      }
      setPendingAttachmentIds((prev) => [...prev, ...newIds]);
      pushToast({
        title: `${newIds.length} lampiran disimpan untuk akses offline`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title:
          err instanceof Error ? err.message : 'Gagal menambahkan lampiran.',
        variant: 'danger',
      });
    } finally {
      setUploadingAtt(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul tugas wajib diisi.');
      return;
    }
    await saveTask(
      {
        title,
        subjectId: subjectId || undefined,
        subjectName,
        description,
        dueDate,
        dueTime,
        status,
        attachmentIds: pendingAttachmentIds,
      },
      editing?.id
    );
    pushToast({
      title: editing ? 'Tugas diperbarui' : 'Tugas ditambahkan',
      variant: 'success',
    });
    setModalOpen(false);
  };

  const subjectFilterOptions = [
    {value: 'all', label: 'Semua Mata Pelajaran'},
    ...subjects.map((s) => ({value: s.name, label: s.name})),
  ];

  if (!activeClass) {
    return (
      <div className="cm-animate-fade-in space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Daftar Tugas
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Tambahkan kelas terlebih dahulu agar daftar tugas tersimpan rapi per kelas.
          </p>
        </div>

        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Belum ada kelas aktif"
          description="Buat kelas terlebih dahulu untuk mulai mencatat PR, proyek, dan deadline tugas kelas tersebut."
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
            Daftar Tugas · {activeClass.name}
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Kelola PR, proyek, deadline, serta lampiran gambar dan PDF untuk {activeClass.name}.
          </p>
        </div>

        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Tambah Tugas</span>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] p-1">
          {(
            [
              {id: 'all', label: 'Semua'},
              {id: 'todo', label: 'Belum'},
              {id: 'in_progress', label: 'Dikerjakan'},
              {id: 'done', label: 'Selesai'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-[var(--cm-radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.id
                  ? 'bg-[var(--cm-bg-card)] text-[var(--cm-text-primary)] shadow-[var(--cm-shadow-sm)]'
                  : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-52">
          <CustomSelect
            value={subjectFilter}
            onChange={setSubjectFilter}
            options={subjectFilterOptions}
          />
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cm-text-secondary)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tugas..."
            className="min-h-[42px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] pl-9 pr-3.5 text-sm text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:border-[var(--cm-accent)] focus:outline-none"
          />
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="Belum ada tugas di daftar ini"
          description={
            tasks.length === 0
              ? 'Tambahkan tugas sekolah pertama Anda atau impor daftar tugas melalui Settings → Impor Tugas.'
              : 'Tidak ada tugas yang sesuai dengan filter saat ini.'
          }
          action={
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              <span>Tambah Tugas</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const taskAttachments = attachments.filter((a) =>
              task.attachmentIds?.includes(a.id)
            );
            const isOverdue =
              task.status !== 'done' &&
              Boolean(task.dueDate) &&
              task.dueDate! < todayStr;

            return (
              <Card key={task.id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        void updateTaskStatus(
                          task.id,
                          task.status === 'done' ? 'todo' : 'done'
                        )
                      }
                      aria-label={`Ubah status ${task.title}`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        task.status === 'done'
                          ? 'border-[var(--cm-success)] bg-[var(--cm-success)] text-white'
                          : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)] hover:border-[var(--cm-accent)]'
                      }`}
                    >
                      {task.status === 'done' && (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={`font-display text-base font-semibold ${
                          task.status === 'done'
                            ? 'text-[var(--cm-text-secondary)] line-through'
                            : 'text-[var(--cm-text-primary)]'
                        }`}
                      >
                        {task.title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--cm-text-secondary)]">
                        <span>{task.subjectName || 'Umum'}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.status === 'done'
                              ? 'text-[var(--cm-success)]'
                              : task.status === 'in_progress'
                              ? 'text-[var(--cm-accent-text)]'
                              : ''
                          }
                        >
                          {STATUS_LABELS[task.status]}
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
                              Deadline: {formatIndonesianDate(task.dueDate)}
                              {task.dueTime ? ` ${task.dueTime}` : ''}
                            </span>
                          </>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[var(--cm-text-secondary)]">
                          {task.description}
                        </p>
                      )}

                      {taskAttachments.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {taskAttachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => void openAttachment(att)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-2.5 py-1 text-xs text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]"
                            >
                              <FileText className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                              <span className="max-w-[160px] truncate">
                                {att.fileName}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-start">
                    <div className="w-40">
                      <CustomSelect
                        value={task.status}
                        onChange={(val) =>
                          void updateTaskStatus(task.id, val as TaskStatus)
                        }
                        options={[
                          {value: 'todo', label: 'Belum dikerjakan'},
                          {value: 'in_progress', label: 'Sedang dikerjakan'},
                          {value: 'done', label: 'Selesai'},
                        ]}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      aria-label={`Edit ${task.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteTask(task.id)}
                      aria-label={`Hapus ${task.title}`}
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

      {/* Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Tugas' : 'Tambah Tugas Baru'}
        maxWidth="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="task-form" variant="primary">
              Simpan Tugas
            </Button>
          </>
        }
      >
        <form id="task-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Judul Tugas *"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setFormError('');
            }}
            placeholder="Contoh: Latihan Soal Integral Halaman 42"
            error={formError}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            {subjects.length > 0 ? (
              <CustomSelect
                label="Mata Pelajaran"
                value={subjectName}
                onChange={(val) => {
                  setSubjectName(val);
                  const found = subjects.find((s) => s.name === val);
                  setSubjectId(found?.id || '');
                }}
                placeholder="Pilih mata pelajaran..."
                options={[
                  {value: '', label: 'Umum / Lainnya'},
                  ...subjects.map((s) => ({value: s.name, label: s.name})),
                ]}
              />
            ) : (
              <Input
                label="Mata Pelajaran"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="Contoh: Matematika"
              />
            )}

            <CustomSelect
              label="Status Tugas"
              value={status}
              onChange={(val) => setStatus(val as TaskStatus)}
              options={[
                {value: 'todo', label: 'Belum dikerjakan'},
                {value: 'in_progress', label: 'Sedang dikerjakan'},
                {value: 'done', label: 'Selesai'},
              ]}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <DatePickerInput
              label="Tanggal Deadline"
              value={dueDate}
              onChange={setDueDate}
            />
            <Input
              label="Waktu Deadline (opsional)"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
            />
          </div>

          <Textarea
            label="Deskripsi / Catatan Tugas"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detail soal, halaman buku, atau instruksi pengumpulan..."
          />

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--cm-text-secondary)]">
                Lampiran (Gambar atau PDF, maks 15 MB)
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 py-1.5 text-xs font-medium text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]">
                <Paperclip className="h-3.5 w-3.5" />
                <span>{uploadingAtt ? 'Menyimpan...' : 'Tambah Lampiran'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  onChange={handleAttachmentUpload}
                  className="hidden"
                />
              </label>
            </div>

            {pendingAttachmentIds.length > 0 && (
              <div className="space-y-1.5">
                {pendingAttachmentIds.map((attId) => {
                  const meta = attachments.find((a) => a.id === attId);
                  if (!meta) return null;
                  return (
                    <div
                      key={attId}
                      className="flex items-center justify-between rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/50 px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => void openAttachment(meta)}
                        className="truncate font-medium text-[var(--cm-text-primary)] hover:underline"
                      >
                        {meta.fileName} ({formatBytes(meta.size)})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAttachmentIds((prev) =>
                            prev.filter((id) => id !== attId)
                          )
                        }
                        className="text-[var(--cm-danger)] hover:underline"
                      >
                        Lepas
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
};
