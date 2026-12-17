import React, {useState} from 'react';
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Edit2,
  Eye,
  FileText,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {AIScanScheduleModal} from '../components/modals/AIScanScheduleModal';
import {ClassFormModal} from '../components/modals/ClassFormModal';
import {DeleteClassModal} from '../components/modals/DeleteClassModal';
import {Button, Card, EmptyState, Modal} from '../components/ui/Primitives';
import {useClassMate} from '../context/ClassMateContext';
import type {NavTab, SchoolClass} from '../types/classmate';

interface ClassesPageProps {
  onNavigate: (tab: NavTab) => void;
}

export const ClassesPage: React.FC<ClassesPageProps> = ({onNavigate}) => {
  const {
    allClasses,
    activeClass,
    selectClass,
    toggleClassActive,
    getClassImpactCounts,
    pushToast,
  } = useClassMate();

  const [formOpen, setFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [deletingClass, setDeletingClass] = useState<SchoolClass | null>(null);
  const [detailClass, setDetailClass] = useState<SchoolClass | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  const openCreate = () => {
    setEditingClass(null);
    setFormOpen(true);
  };

  const openEdit = (cls: SchoolClass) => {
    setEditingClass(cls);
    setFormOpen(true);
  };

  const handleActivateAndOpen = async (cls: SchoolClass) => {
    if (cls.isActive === false) {
      await toggleClassActive(cls.id, true);
    }
    await selectClass(cls.id);
    pushToast({
      title: `Beralih ke kelas ${cls.name}`,
      variant: 'success',
    });
  };

  const detailCounts = detailClass ? getClassImpactCounts(detailClass.id) : null;

  return (
    <div className="cm-animate-fade-in space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Manajemen Kelas
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Tambahkan, ubah nama, kelola jadwal, atau arsipkan kelas. Data tiap kelas tersimpan terpisah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setScanOpen(true)}>
            <Sparkles className="h-4 w-4" />
            <span>Impor Jadwal AI</span>
          </Button>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Tambah Kelas</span>
          </Button>
        </div>
      </div>

      {allClasses.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Belum ada kelas terdaftar"
          description="ClassMate mendukung semua format nama kelas sekolah Anda. Mulai dengan menambahkan kelas secara manual atau mengimpor jadwal melalui AI Scan."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" size="sm" onClick={openCreate}>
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
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {allClasses.map((cls) => {
            const counts = getClassImpactCounts(cls.id);
            const isCurrent = activeClass?.id === cls.id;
            const isArchived = cls.isActive === false;

            return (
              <Card
                key={cls.id}
                className={`flex flex-col justify-between p-4 transition-colors ${
                  isCurrent
                    ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]/35'
                    : isArchived
                    ? 'opacity-80'
                    : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-display text-lg font-bold text-[var(--cm-text-primary)]">
                          {cls.name}
                        </h3>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--cm-accent-text)]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Aktif
                          </span>
                        )}
                        {isArchived && (
                          <span className="text-[11px] font-medium text-[var(--cm-text-secondary)]">
                            · Nonaktif
                          </span>
                        )}
                      </div>
                      {cls.academicYear && (
                        <p className="mt-0.5 truncate text-xs text-[var(--cm-text-secondary)]">
                          {cls.academicYear}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailClass(cls)}
                        aria-label={`Detail kelas ${cls.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(cls)}
                        aria-label={`Edit kelas ${cls.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingClass(cls)}
                        aria-label={`Hapus kelas ${cls.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-danger-soft)] hover:text-[var(--cm-danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {cls.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-[var(--cm-text-secondary)]">
                      {cls.description}
                    </p>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-border-subtle)] bg-[var(--cm-bg-input)]/40 p-2.5 text-xs text-[var(--cm-text-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                      {counts.schedules} jadwal
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                      {counts.tasks} tugas
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                      {counts.events} agenda
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                      {counts.notes} catatan
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cm-border-subtle)] pt-3">
                  {!isCurrent ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void handleActivateAndOpen(cls)}
                    >
                      Pilih Kelas Ini
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onNavigate('schedule')}
                    >
                      Lihat Jadwal
                    </Button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      void toggleClassActive(cls.id, isArchived)
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]"
                  >
                    {isArchived ? (
                      <>
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        <span>Aktifkan</span>
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        <span>Nonaktifkan</span>
                      </>
                    )}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Detail Class Modal */}
      <Modal
        open={Boolean(detailClass)}
        onClose={() => setDetailClass(null)}
        title={detailClass ? `Detail Kelas · ${detailClass.name}` : 'Detail Kelas'}
        subtitle={
          detailClass?.academicYear ||
          (detailClass?.isActive === false ? 'Status: Nonaktif' : 'Status: Aktif')
        }
        maxWidth="md"
        footer={
          detailClass && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  const target = detailClass;
                  setDetailClass(null);
                  openEdit(target);
                }}
              >
                <Edit2 className="h-4 w-4" />
                <span>Edit Kelas</span>
              </Button>
              <Button
                variant="primary"
                onClick={async () => {
                  const target = detailClass;
                  setDetailClass(null);
                  await handleActivateAndOpen(target);
                  onNavigate('dashboard');
                }}
              >
                Buka Dashboard Kelas
              </Button>
            </>
          )
        }
      >
        {detailClass && detailCounts && (
          <div className="space-y-4 text-xs">
            {detailClass.description && (
              <p className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border-subtle)] bg-[var(--cm-bg-input)]/40 p-3 text-[var(--cm-text-primary)]">
                {detailClass.description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/35 p-3">
                <div className="flex items-center gap-1.5 text-[var(--cm-text-secondary)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                  <span>Jadwal</span>
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--cm-text-primary)]">
                  {detailCounts.schedules}
                </div>
              </div>
              <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/35 p-3">
                <div className="flex items-center gap-1.5 text-[var(--cm-text-secondary)]">
                  <CheckSquare className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                  <span>Tugas</span>
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--cm-text-primary)]">
                  {detailCounts.tasks}
                </div>
              </div>
              <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/35 p-3">
                <div className="flex items-center gap-1.5 text-[var(--cm-text-secondary)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                  <span>Agenda</span>
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--cm-text-primary)]">
                  {detailCounts.events}
                </div>
              </div>
              <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/35 p-3">
                <div className="flex items-center gap-1.5 text-[var(--cm-text-secondary)]">
                  <BookOpen className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                  <span>Mapel</span>
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--cm-text-primary)]">
                  {detailCounts.subjects}
                </div>
              </div>
              <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/35 p-3">
                <div className="flex items-center gap-1.5 text-[var(--cm-text-secondary)]">
                  <FileText className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                  <span>Catatan</span>
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--cm-text-primary)]">
                  {detailCounts.notes}
                </div>
              </div>
            </div>

            <div className="space-y-1 text-[var(--cm-text-secondary)]">
              <div>
                Dibuat:{' '}
                {new Date(detailClass.createdAt).toLocaleString('id-ID')}
              </div>
              <div>
                Terakhir diperbarui:{' '}
                {new Date(detailClass.updatedAt).toLocaleString('id-ID')}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ClassFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingClass={editingClass}
      />

      <DeleteClassModal
        targetClass={deletingClass}
        onClose={() => setDeletingClass(null)}
      />

      <AIScanScheduleModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
      />
    </div>
  );
};
