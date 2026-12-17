import React, {useState} from 'react';
import {BookOpen, Edit2, GraduationCap, Plus, Trash2, User} from 'lucide-react';
import {ClassFormModal} from '../components/modals/ClassFormModal';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
} from '../components/ui/Primitives';
import {useClassMate} from '../context/ClassMateContext';
import type {SubjectItem} from '../types/classmate';

const SUBJECT_COLORS = [
  '#B78B5B',
  '#3D6B82',
  '#4A7C59',
  '#8C5A6A',
  '#6E6396',
  '#A66D3F',
];

export const SubjectsPage: React.FC = () => {
  const {
    activeClass,
    activeSubjects: subjects,
    activeTasks: tasks,
    activeSchedules: schedules,
    saveSubject,
    deleteSubject,
    pushToast,
  } = useClassMate();

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectItem | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [teacher, setTeacher] = useState('');
  const [color, setColor] = useState(SUBJECT_COLORS[0]);
  const [error, setError] = useState('');

  const openCreate = () => {
    if (!activeClass) {
      setClassModalOpen(true);
      return;
    }
    setEditing(null);
    setName('');
    setCode('');
    setTeacher('');
    setColor(SUBJECT_COLORS[0]);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (subj: SubjectItem) => {
    setEditing(subj);
    setName(subj.name);
    setCode(subj.code || '');
    setTeacher(subj.teacher || '');
    setColor(subj.color || SUBJECT_COLORS[0]);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama mata pelajaran wajib diisi.');
      return;
    }
    await saveSubject(
      {name, code, teacher, color},
      editing?.id
    );
    pushToast({
      title: editing
        ? `Mata pelajaran "${name.trim()}" diperbarui`
        : `Mata pelajaran "${name.trim()}" ditambahkan`,
      variant: 'success',
    });
    setModalOpen(false);
  };

  if (!activeClass) {
    return (
      <div className="cm-animate-fade-in space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Daftar Mata Pelajaran
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Tambahkan kelas terlebih dahulu untuk mengelola mata pelajaran per kelas.
          </p>
        </div>

        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Belum ada kelas aktif"
          description="Buat kelas pertama Anda agar daftar mata pelajaran, guru pengampu, dan jadwal tetap rapi terpisah per kelas."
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
            Daftar Mata Pelajaran · {activeClass.name}
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Hubungkan mata pelajaran dengan jadwal dan tugas di {activeClass.name}.
          </p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Tambah Mata Pelajaran</span>
        </Button>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="Belum ada mata pelajaran"
          description="Tambahkan mata pelajaran sekolah Anda beserta nama guru atau kodenya agar lebih mudah dipilih di jadwal dan tugas."
          action={
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              <span>Tambah Mata Pelajaran Pertama</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subj) => {
            const linkedTasks = tasks.filter(
              (t) =>
                t.subjectId === subj.id ||
                t.subjectName?.toLowerCase() === subj.name.toLowerCase()
            ).length;
            const linkedSlots = schedules.filter(
              (s) =>
                s.subjectId === subj.id ||
                s.subjectName.toLowerCase() === subj.name.toLowerCase()
            ).length;

            return (
              <Card key={subj.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{backgroundColor: subj.color || SUBJECT_COLORS[0]}}
                        aria-hidden="true"
                      />
                      <h3 className="truncate font-display text-base font-semibold text-[var(--cm-text-primary)]">
                        {subj.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(subj)}
                        aria-label={`Edit ${subj.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSubject(subj.id)}
                        aria-label={`Hapus ${subj.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-danger-soft)] hover:text-[var(--cm-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-[var(--cm-text-secondary)]">
                    {subj.code && <div>Kode: {subj.code}</div>}
                    {subj.teacher && (
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5" />
                        <span>{subj.teacher}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-[var(--cm-border-subtle)] pt-3 text-xs text-[var(--cm-text-secondary)]">
                  <span>{linkedSlots} sesi/minggu</span>
                  <span aria-hidden="true">·</span>
                  <span>{linkedTasks} tugas aktif</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
        maxWidth="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="subject-form" variant="primary">
              Simpan
            </Button>
          </>
        }
      >
        <form id="subject-form" onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nama Mata Pelajaran *"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder="Contoh: Matematika Wajib"
            error={error}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Kode Mapel (opsional)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Contoh: MTK-01"
            />
            <Input
              label="Nama Guru (opsional)"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
              placeholder="Contoh: Ibu Sari, S.Pd."
            />
          </div>
          <div>
            <span className="mb-2 block text-xs font-medium text-[var(--cm-text-secondary)]">
              Warna Identifikasi
            </span>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Pilih warna ${c}`}
                  className={`h-8 w-8 rounded-full border-2 transition-transform ${
                    color === c
                      ? 'scale-110 border-[var(--cm-text-primary)]'
                      : 'border-transparent'
                  }`}
                  style={{backgroundColor: c}}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
