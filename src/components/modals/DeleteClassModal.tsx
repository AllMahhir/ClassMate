import React, {useEffect, useMemo, useState} from 'react';
import {AlertTriangle, ArrowRightLeft, Trash2} from 'lucide-react';
import {CustomSelect} from '../ui/CustomSelect';
import {Button, Modal} from '../ui/Primitives';
import {useClassMate} from '../../context/ClassMateContext';
import type {SchoolClass} from '../../types/classmate';

interface DeleteClassModalProps {
  targetClass: SchoolClass | null;
  onClose: () => void;
  onDeleted?: () => void;
}

export const DeleteClassModal: React.FC<DeleteClassModalProps> = ({
  targetClass,
  onClose,
  onDeleted,
}) => {
  const {classes, getClassImpactCounts, deleteClass} = useClassMate();
  const [mode, setMode] = useState<'soft_with_data' | 'move_data_to_class'>(
    'soft_with_data'
  );
  const [targetMoveId, setTargetMoveId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const otherActiveClasses = useMemo(
    () =>
      targetClass
        ? classes.filter((c) => c.id !== targetClass.id)
        : [],
    [classes, targetClass]
  );

  const impact = useMemo(
    () =>
      targetClass
        ? getClassImpactCounts(targetClass.id)
        : {schedules: 0, tasks: 0, events: 0, subjects: 0, notes: 0, total: 0},
    [targetClass, getClassImpactCounts]
  );

  useEffect(() => {
    if (!targetClass) return;
    setMode('soft_with_data');
    setTargetMoveId(otherActiveClasses[0]?.id || '');
  }, [targetClass, otherActiveClasses]);

  const handleConfirm = async () => {
    if (!targetClass) return;
    if (mode === 'move_data_to_class' && !targetMoveId) return;

    setDeleting(true);
    try {
      await deleteClass(targetClass.id, {
        mode,
        targetClassId: mode === 'move_data_to_class' ? targetMoveId : undefined,
      });
      onDeleted?.();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={Boolean(targetClass)}
      onClose={() => {
        if (!deleting) onClose();
      }}
      title={targetClass ? `Hapus Kelas "${targetClass.name}"?` : 'Hapus Kelas'}
      subtitle="Tindakan ini akan memengaruhi seluruh data akademik yang terhubung ke kelas ini."
      maxWidth="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Batal
          </Button>
          <Button
            variant="danger"
            onClick={() => void handleConfirm()}
            disabled={
              deleting ||
              (mode === 'move_data_to_class' && !targetMoveId)
            }
          >
            <Trash2 className="h-4 w-4" />
            <span>{deleting ? 'Memproses...' : 'Konfirmasi Hapus Kelas'}</span>
          </Button>
        </>
      }
    >
      {targetClass && (
        <div className="space-y-4">
          <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-warning)]/45 bg-[var(--cm-warning-soft)] p-3.5 text-xs">
            <div className="flex items-start gap-2.5 text-[var(--cm-warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1.5">
                <p className="font-semibold">
                  Dampak Penghapusan pada Data Terkait
                </p>
                {impact.total === 0 ? (
                  <p className="text-[var(--cm-text-primary)]">
                    Kelas ini belum memiliki jadwal, tugas, catatan, mapel, atau agenda terkait.
                  </p>
                ) : (
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[var(--cm-text-primary)]">
                    <li>Jadwal pelajaran: {impact.schedules} sesi</li>
                    <li>Daftar tugas: {impact.tasks} tugas</li>
                    <li>Agenda kalender: {impact.events} agenda</li>
                    <li>Mata pelajaran: {impact.subjects} mapel</li>
                    <li>Catatan: {impact.notes} catatan</li>
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[var(--cm-text-primary)]">
              Pilih Perlakuan Data Akademik:
            </p>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-[var(--cm-radius-md)] border p-3.5 transition-colors ${
                mode === 'soft_with_data'
                  ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]'
                  : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 hover:bg-[var(--cm-bg-hover)]'
              }`}
            >
              <input
                type="radio"
                name="delete-class-mode"
                checked={mode === 'soft_with_data'}
                onChange={() => setMode('soft_with_data')}
                className="mt-0.5 accent-[var(--cm-accent)]"
              />
              <div className="text-xs">
                <div className="font-semibold text-[var(--cm-text-primary)]">
                  Hapus kelas beserta seluruh data terkait (dapat dipulihkan 30 hari)
                </div>
                <p className="mt-0.5 text-[var(--cm-text-secondary)]">
                  Kelas dan {impact.total} data akademik terkait dipindahkan ke riwayat pemulihan selama 30 hari serta dapat dibatalkan lewat Undo.
                </p>
              </div>
            </label>

            {otherActiveClasses.length > 0 && impact.total > 0 && (
              <div
                className={`rounded-[var(--cm-radius-md)] border p-3.5 transition-colors ${
                  mode === 'move_data_to_class'
                    ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]'
                    : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40'
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="radio"
                    name="delete-class-mode"
                    checked={mode === 'move_data_to_class'}
                    onChange={() => setMode('move_data_to_class')}
                    className="mt-0.5 accent-[var(--cm-accent)]"
                  />
                  <div className="flex-1 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[var(--cm-text-primary)]">
                      <ArrowRightLeft className="h-3.5 w-3.5 text-[var(--cm-accent-text)]" />
                      <span>Pindahkan data ke kelas lain terlebih dahulu</span>
                    </div>
                    <p className="mt-0.5 text-[var(--cm-text-secondary)]">
                      Seluruh jadwal, tugas, agenda, mapel, dan catatan dipindahkan ke kelas tujuan sebelum kelas ini dihapus.
                    </p>
                  </div>
                </label>

                {mode === 'move_data_to_class' && (
                  <div className="mt-3 pl-7">
                    <CustomSelect
                      label="Pilih Kelas Tujuan"
                      value={targetMoveId}
                      onChange={setTargetMoveId}
                      options={otherActiveClasses.map((c) => ({
                        value: c.id,
                        label: c.name,
                        subtitle: c.academicYear,
                      }))}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
