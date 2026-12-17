import React, {useState} from 'react';
import {AlertTriangle, CheckCircle2, FileUp, Sparkles, Trash2} from 'lucide-react';
import {DatePickerInput} from '../ui/DatePickerInput';
import {Button, Modal, Textarea} from '../ui/Primitives';
import {useClassMate} from '../../context/ClassMateContext';
import type {ExtractedTaskDraft, ImportTasksResponse} from '../../types/classmate';

interface AIImportTasksModalProps {
  open: boolean;
  onClose: () => void;
}

export const AIImportTasksModal: React.FC<AIImportTasksModalProps> = ({
  open,
  onClose,
}) => {
  const {isOnline, importConfirmedTasks, pushToast} = useClassMate();

  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState('');
  const [step, setStep] = useState<'input' | 'processing' | 'preview'>('input');
  const [drafts, setDrafts] = useState<ExtractedTaskDraft[]>([]);
  const [unreadableNotes, setUnreadableNotes] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setFile(null);
    setRawText('');
    setStep('input');
    setDrafts([]);
    setUnreadableNotes([]);
    setErrorMsg('');
  };

  const handleClose = () => {
    if (step === 'processing' || saving) return;
    reset();
    onClose();
  };

  const handleExtract = async () => {
    if (!isOnline) {
      setErrorMsg('Impor tugas membutuhkan koneksi internet.');
      return;
    }
    if (!file && !rawText.trim()) {
      setErrorMsg('Unggah file foto/PDF atau tempel teks daftar tugas.');
      return;
    }

    setErrorMsg('');
    setStep('processing');
    try {
      const formData = new FormData();
      if (file) formData.append('file', file);
      if (rawText.trim()) formData.append('rawText', rawText.trim());

      const resp = await fetch('/api/ai/import-tasks', {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal membaca daftar tugas.');
      }

      const result = data as ImportTasksResponse;
      setDrafts(result.tasks || []);
      setUnreadableNotes(result.unreadableNotes || []);
      setStep('preview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengekstrak daftar tugas.'
      );
      setStep('input');
    }
  };

  const handleConfirm = async () => {
    const valid = drafts.filter((d) => d.title.trim().length > 0);
    if (valid.length === 0) {
      setErrorMsg('Tidak ada tugas valid untuk disimpan.');
      return;
    }

    setSaving(true);
    try {
      const count = await importConfirmedTasks(valid);
      pushToast({
        title: `${count} tugas berhasil diimpor`,
        variant: 'success',
      });
      reset();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Impor Tugas dari Dokumen"
      subtitle="Ekstrak daftar PR dan tugas dari foto, PDF, atau teks lalu periksa sebelum disimpan."
      maxWidth="xl"
      footer={
        step === 'input' ? (
          <>
            <Button variant="secondary" onClick={handleClose}>
              Batal
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleExtract()}
              disabled={!isOnline}
            >
              <Sparkles className="h-4 w-4" />
              <span>Baca Daftar Tugas</span>
            </Button>
          </>
        ) : step === 'preview' ? (
          <>
            <Button
              variant="secondary"
              onClick={() => setStep('input')}
              disabled={saving}
            >
              Kembali
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleConfirm()}
              disabled={saving}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : `Simpan ${drafts.length} Tugas`}</span>
            </Button>
          </>
        ) : null
      }
    >
      {step === 'input' && (
        <div className="space-y-4">
          {!isOnline && (
            <div className="flex items-start gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-warning)]/40 bg-[var(--cm-warning-soft)] p-3 text-xs text-[var(--cm-warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Impor tugas menggunakan AI membutuhkan koneksi internet.</span>
            </div>
          )}

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-[var(--cm-radius-lg)] border-2 border-dashed border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 px-6 py-6 text-center hover:border-[var(--cm-accent)]">
            <FileUp className="mb-2 h-7 w-7 text-[var(--cm-accent-text)]" />
            <span className="text-sm font-medium text-[var(--cm-text-primary)]">
              {file ? file.name : 'Unggah foto catatan tugas atau file PDF'}
            </span>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setErrorMsg('');
              }}
              className="hidden"
            />
          </label>

          <Textarea
            label="Atau Tempel Teks Daftar Tugas (opsional)"
            rows={4}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setErrorMsg('');
            }}
            placeholder="Contoh:&#10;- PR Matematika hal 25 dikumpulkan Jumat&#10;- Makalah Sejarah bab 3 deadline 20 Des"
          />

          {errorMsg && (
            <p className="rounded-lg bg-[var(--cm-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--cm-danger)]">
              {errorMsg}
            </p>
          )}
        </div>
      )}

      {step === 'processing' && (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <Sparkles className="mb-3 h-8 w-8 animate-pulse text-[var(--cm-accent-text)]" />
          <p className="font-display text-base font-semibold text-[var(--cm-text-primary)]">
            Mengekstrak Daftar Tugas...
          </p>
          <p className="mt-1 text-xs text-[var(--cm-text-secondary)]">
            Menyiapkan preview tugas untuk Anda periksa sebelum disimpan.
          </p>
        </div>
      )}

      {step === 'preview' && (
        <div className="space-y-3">
          {unreadableNotes.length > 0 && (
            <div className="rounded-lg bg-[var(--cm-warning-soft)] p-3 text-xs text-[var(--cm-warning)]">
              {unreadableNotes.join('; ')}
            </div>
          )}

          {drafts.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--cm-text-secondary)]">
              Tidak ditemukan tugas dari dokumen tersebut.
            </p>
          ) : (
            drafts.map((t) => (
              <div
                key={t.tempId}
                className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={t.title}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((x) =>
                          x.tempId === t.tempId
                            ? {...x, title: e.target.value}
                            : x
                        )
                      )
                    }
                    placeholder="Judul tugas"
                    className="min-h-[38px] flex-1 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 text-sm font-medium text-[var(--cm-text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDrafts((prev) => prev.filter((x) => x.tempId !== t.tempId))
                    }
                    aria-label="Hapus item"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-danger-soft)] hover:text-[var(--cm-danger)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={t.subjectName}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((x) =>
                          x.tempId === t.tempId
                            ? {...x, subjectName: e.target.value}
                            : x
                        )
                      )
                    }
                    placeholder="Mata pelajaran"
                    className="min-h-[42px] rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 text-xs text-[var(--cm-text-primary)]"
                  />
                  <DatePickerInput
                    value={t.dueDate}
                    onChange={(d) =>
                      setDrafts((prev) =>
                        prev.map((x) =>
                          x.tempId === t.tempId ? {...x, dueDate: d} : x
                        )
                      )
                    }
                    placeholder="Deadline"
                  />
                  <input
                    type="time"
                    value={t.dueTime}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((x) =>
                          x.tempId === t.tempId
                            ? {...x, dueTime: e.target.value}
                            : x
                        )
                      )
                    }
                    className="min-h-[42px] rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 text-xs text-[var(--cm-text-primary)]"
                  />
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </Modal>
  );
};
