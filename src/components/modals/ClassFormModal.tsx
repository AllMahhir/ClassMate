import React, {useEffect, useState} from 'react';
import {Button, Input, Modal, Textarea} from '../ui/Primitives';
import {useClassMate} from '../../context/ClassMateContext';
import type {SchoolClass} from '../../types/classmate';

interface ClassFormModalProps {
  open: boolean;
  onClose: () => void;
  editingClass?: SchoolClass | null;
  onSaved?: (cls: SchoolClass) => void;
}

export const ClassFormModal: React.FC<ClassFormModalProps> = ({
  open,
  onClose,
  editingClass = null,
  onSaved,
}) => {
  const {createClass, renameClass, pushToast} = useClassMate();
  const [name, setName] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [activateOnCreate, setActivateOnCreate] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingClass) {
      setName(editingClass.name);
      setAcademicYear(editingClass.academicYear || '');
      setDescription(editingClass.description || '');
      setIsActive(editingClass.isActive !== false);
    } else {
      setName('');
      setAcademicYear('');
      setDescription('');
      setIsActive(true);
      setActivateOnCreate(true);
    }
    setError('');
  }, [open, editingClass]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nama kelas wajib diisi.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const saved = editingClass
        ? await renameClass(editingClass.id, trimmed, {
            academicYear: academicYear.trim(),
            description: description.trim(),
            isActive,
          })
        : await createClass(trimmed, {
            academicYear: academicYear.trim(),
            description: description.trim(),
            activate: activateOnCreate,
          });

      pushToast({
        title: editingClass
          ? `Kelas "${saved.name}" diperbarui`
          : `Kelas "${saved.name}" ditambahkan`,
        variant: 'success',
      });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan data kelas.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title={editingClass ? 'Edit Detail Kelas' : 'Tambah Kelas Baru'}
      subtitle="Mendukung semua format penamaan sekolah seperti X.1, XII IPA 2, 7A, Grade 10, atau Kelas Reguler A."
      maxWidth="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            type="submit"
            form="class-form"
            variant="primary"
            disabled={saving}
          >
            {saving
              ? 'Menyimpan...'
              : editingClass
              ? 'Simpan Perubahan'
              : 'Tambah Kelas'}
          </Button>
        </>
      }
    >
      <form id="class-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Nama Kelas *"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
          placeholder="Contoh: XII IPA 2, 8B, Grade 10, atau Kelas Reguler A"
          error={error}
          autoFocus
        />

        <Input
          label="Tahun Ajaran / Periode (opsional)"
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          placeholder="Contoh: 2026/2027 · Semester Genap"
        />

        <Textarea
          label="Keterangan / Wali Kelas (opsional)"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Catatan tambahan tentang kelas ini..."
        />

        {editingClass ? (
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--cm-text-primary)]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[var(--cm-accent)]"
            />
            <span>Kelas berstatus aktif (tampil di pemilih kelas cepat)</span>
          </label>
        ) : (
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--cm-text-primary)]">
            <input
              type="checkbox"
              checked={activateOnCreate}
              onChange={(e) => setActivateOnCreate(e.target.checked)}
              className="h-4 w-4 accent-[var(--cm-accent)]"
            />
            <span>Langsung jadikan kelas aktif setelah dibuat</span>
          </label>
        )}
      </form>
    </Modal>
  );
};
