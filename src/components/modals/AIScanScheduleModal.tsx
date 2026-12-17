import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {CustomSelect} from '../ui/CustomSelect';
import {Button, Modal} from '../ui/Primitives';
import {normalizeClassNameKey, useClassMate} from '../../context/ClassMateContext';
import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type DetectClassesResponse,
  type ExtractedScheduleDraft,
  type ScanScheduleClassResult,
  type ScanScheduleResponse,
  type TeacherLegendEntry,
} from '../../types/classmate';
import {timeToMinutes} from '../../utils/scheduleUtils';

interface AIScanScheduleModalProps {
  open: boolean;
  onClose: () => void;
}

interface SelectableClassItem {
  id: string;
  name: string;
  selected: boolean;
  confidence?: 'high' | 'medium' | 'low';
  note?: string;
}

type ModalStep =
  | 'upload'
  | 'detecting'
  | 'select_classes'
  | 'scanning'
  | 'preview';

export const AIScanScheduleModal: React.FC<AIScanScheduleModalProps> = ({
  open,
  onClose,
}) => {
  const {allClasses, isOnline, importClassSchedulesBatch, pushToast} =
    useClassMate();

  const [step, setStep] = useState<ModalStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [unreadableNotes, setUnreadableNotes] = useState<string[]>([]);

  // Step 2: Detected / selectable classes + cached document token
  const [documentToken, setDocumentToken] = useState<string | null>(null);
  const [teacherLegend, setTeacherLegend] = useState<TeacherLegendEntry[]>([]);
  const [candidates, setCandidates] = useState<SelectableClassItem[]>([]);
  const [manualClassInput, setManualClassInput] = useState('');

  // Step 4: Extracted schedule results per selected class
  const [resultsByClass, setResultsByClass] = useState<
    ScanScheduleClassResult[]
  >([]);
  const [activePreviewClass, setActivePreviewClass] = useState('');
  const [saving, setSaving] = useState(false);

  const resetModal = () => {
    setStep('upload');
    setFile(null);
    setDocumentToken(null);
    setTeacherLegend([]);
    setErrorMsg('');
    setUnreadableNotes([]);
    setCandidates([]);
    setManualClassInput('');
    setResultsByClass([]);
    setActivePreviewClass('');
  };

  const handleClose = () => {
    if (step === 'detecting' || step === 'scanning' || saving) return;
    resetModal();
    onClose();
  };

  const existingClassByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allClasses) {
      map.set(normalizeClassNameKey(c.name), c.name);
    }
    return map;
  }, [allClasses]);

  // Step 1 -> 2: Detect class names from schedule document
  const handleDetectClasses = async () => {
    if (!isOnline) {
      setErrorMsg(
        'AI Scan membutuhkan koneksi internet. Hubungkan perangkat Anda terlebih dahulu.'
      );
      return;
    }
    if (!file) {
      setErrorMsg('Pilih foto atau PDF jadwal sekolah terlebih dahulu.');
      return;
    }

    setErrorMsg('');
    setDocumentToken(null);
    setTeacherLegend([]);
    setStep('detecting');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const resp = await fetch('/api/ai/detect-classes', {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal mendeteksi daftar kelas.');
      }

      const parsed = data as DetectClassesResponse;
      const detected = parsed.detectedClasses || [];
      setDocumentToken(parsed.documentToken || null);
      setTeacherLegend(parsed.teacherLegend || []);
      setUnreadableNotes(parsed.unreadableNotes || []);

      const initialCandidates: SelectableClassItem[] = detected.map(
        (item, idx) => ({
          id: `det_${Date.now()}_${idx}`,
          name: item.name,
          selected: detected.length === 1,
          confidence: item.confidence,
          note: item.note,
        })
      );

      setCandidates(initialCandidates);
      setStep('select_classes');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Dokumen gagal dibaca. Coba unggah foto atau PDF yang lebih jelas.'
      );
      setStep('upload');
    }
  };

  const addManualCandidate = () => {
    const trimmed = manualClassInput.trim();
    if (!trimmed) return;
    const key = normalizeClassNameKey(trimmed);
    const alreadyInList = candidates.some(
      (c) => normalizeClassNameKey(c.name) === key
    );
    if (alreadyInList) {
      setCandidates((prev) =>
        prev.map((c) =>
          normalizeClassNameKey(c.name) === key ? {...c, selected: true} : c
        )
      );
      setManualClassInput('');
      return;
    }

    setCandidates((prev) => [
      ...prev,
      {
        id: `manual_cls_${Date.now()}`,
        name: trimmed,
        selected: true,
        confidence: 'high',
        note: 'Ditambahkan manual',
      },
    ]);
    setManualClassInput('');
    setErrorMsg('');
  };

  const selectedCandidates = useMemo(() => {
    const seen = new Set<string>();
    const out: SelectableClassItem[] = [];
    for (const item of candidates) {
      if (!item.selected) continue;
      const trimmed = item.name.trim();
      if (!trimmed) continue;
      const key = normalizeClassNameKey(trimmed);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({...item, name: trimmed});
    }
    return out;
  }, [candidates]);

  // Step 2 -> 3: Extract timetable for selected classes (reuses cached documentToken first)
  const handleExtractSelected = async () => {
    if (!documentToken && !file) {
      setStep('upload');
      return;
    }
    if (selectedCandidates.length === 0) {
      setErrorMsg('Pilih atau tambahkan minimal satu kelas terlebih dahulu.');
      return;
    }

    const targetClassNames = selectedCandidates
      .slice(0, 12)
      .map((c) => c.name);

    setErrorMsg('');
    setStep('scanning');

    try {
      const sendMultipartFallback = async () => {
        if (!file) {
          throw new Error(
            'Sesi dokumen telah kedaluwarsa. Unggah ulang foto atau PDF jadwal.'
          );
        }
        const formData = new FormData();
        formData.append('classNames', JSON.stringify(targetClassNames));
        if (teacherLegend.length > 0) {
          formData.append('teacherLegend', JSON.stringify(teacherLegend));
        }
        formData.append('file', file);
        const fallbackResp = await fetch('/api/ai/scan-schedule', {
          method: 'POST',
          body: formData,
        });
        const fallbackData = await fallbackResp.json();
        if (!fallbackResp.ok) {
          throw new Error(
            fallbackData.error || 'Gagal mengekstrak jadwal pelajaran.'
          );
        }
        return fallbackData as ScanScheduleResponse;
      };

      let result: ScanScheduleResponse;

      if (documentToken) {
        const resp = await fetch('/api/ai/scan-schedule', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            documentToken,
            classNames: targetClassNames,
            teacherLegend,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          if (
            resp.status === 400 &&
            typeof data?.error === 'string' &&
            data.error.toLowerCase().includes('kedaluwarsa') &&
            file
          ) {
            setDocumentToken(null);
            result = await sendMultipartFallback();
          } else {
            throw new Error(data.error || 'Gagal mengekstrak jadwal pelajaran.');
          }
        } else {
          result = data as ScanScheduleResponse;
        }
      } else {
        result = await sendMultipartFallback();
      }

      const extractedResults: ScanScheduleClassResult[] =
        result.results && result.results.length > 0
          ? result.results
          : [
              {
                className: targetClassNames[0],
                items: result.items || [],
                unreadableNotes: result.unreadableNotes || [],
                conflicts: result.conflicts || [],
              },
            ];

      setResultsByClass(extractedResults);
      setActivePreviewClass(extractedResults[0]?.className || '');
      if (result.unreadableNotes && result.unreadableNotes.length > 0) {
        setUnreadableNotes((prev) =>
          Array.from(new Set([...prev, ...result.unreadableNotes!]))
        );
      }
      setStep('preview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengekstrak jadwal. Silakan coba lagi.'
      );
      setStep('select_classes');
    }
  };

  const activeResult = useMemo(
    () =>
      resultsByClass.find((r) => r.className === activePreviewClass) ||
      resultsByClass[0] ||
      null,
    [resultsByClass, activePreviewClass]
  );

  const updateDraft = (
    targetClassName: string,
    tempId: string,
    patch: Partial<ExtractedScheduleDraft>
  ) => {
    setResultsByClass((prev) =>
      prev.map((clsRes) =>
        clsRes.className !== targetClassName
          ? clsRes
          : {
              ...clsRes,
              items: clsRes.items.map((d) =>
                d.tempId === tempId ? {...d, ...patch} : d
              ),
            }
      )
    );
  };

  const deleteDraft = (targetClassName: string, tempId: string) => {
    setResultsByClass((prev) =>
      prev.map((clsRes) =>
        clsRes.className !== targetClassName
          ? clsRes
          : {
              ...clsRes,
              items: clsRes.items.filter((d) => d.tempId !== tempId),
            }
      )
    );
  };

  const addManualDraft = (targetClassName: string) => {
    setResultsByClass((prev) =>
      prev.map((clsRes) =>
        clsRes.className !== targetClassName
          ? clsRes
          : {
              ...clsRes,
              items: [
                ...clsRes.items,
                {
                  tempId: `manual_${Date.now()}`,
                  day: 'Senin',
                  startTime: '07:00',
                  endTime: '07:45',
                  subjectName: '',
                  teacher: '',
                  room: '',
                  notes: '',
                  isBreak: false,
                  isSpecialEvent: false,
                  confidence: 'high',
                  needsReview: false,
                },
              ],
            }
      )
    );
  };

  const activeConflicts = useMemo(() => {
    if (!activeResult) return [];
    const msgs: string[] = [];
    for (const day of DAYS_OF_WEEK) {
      const list = activeResult.items
        .filter((d) => d.day === day)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
      for (let i = 0; i < list.length - 1; i += 1) {
        if (timeToMinutes(list[i].endTime) > timeToMinutes(list[i + 1].startTime)) {
          msgs.push(
            `${day}: "${list[i].subjectName || 'Sesi'}" (${list[i].startTime}-${
              list[i].endTime
            }) bertumpuk dengan "${list[i + 1].subjectName || 'Sesi'}" (${
              list[i + 1].startTime
            }-${list[i + 1].endTime})`
          );
        }
      }
    }
    return msgs;
  }, [activeResult]);

  const handleConfirmSave = async () => {
    const cleanedEntries = resultsByClass
      .map((entry) => ({
        className: entry.className.trim(),
        items: entry.items.filter((d) => d.subjectName.trim().length > 0),
      }))
      .filter((entry) => entry.className.length > 0 && entry.items.length > 0);

    if (cleanedEntries.length === 0) {
      setErrorMsg(
        'Tambahkan minimal 1 pelajaran yang valid sebelum menyimpan.'
      );
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const summary = await importClassSchedulesBatch(cleanedEntries);
      const parts: string[] = [];
      if (summary.addedClasses.length > 0) {
        parts.push(`Kelas baru ditambahkan: ${summary.addedClasses.join(', ')}`);
      }
      if (summary.updatedClasses.length > 0) {
        parts.push(
          `Jadwal diperbarui: ${summary.updatedClasses.join(', ')}`
        );
      }
      pushToast({
        title: `${summary.totalSessions} sesi jadwal tersimpan`,
        description: parts.join(' · '),
        variant: 'success',
      });
      resetModal();
      onClose();
    } catch {
      setErrorMsg(
        'Gagal menyimpan jadwal baru. Jadwal lama tetap dipertahankan.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Impor & Perbarui Jadwal dengan AI"
      subtitle="AI akan mendeteksi nama kelas di dokumen terlebih dahulu sebelum mengekstrak jadwal."
      maxWidth="2xl"
      footer={
        step === 'upload' ? (
          <>
            <Button variant="secondary" onClick={handleClose}>
              Batal
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleDetectClasses()}
              disabled={!isOnline || !file}
            >
              <Sparkles className="h-4 w-4" />
              <span>Analisis Dokumen</span>
            </Button>
          </>
        ) : step === 'select_classes' ? (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setErrorMsg('');
                setStep('upload');
              }}
            >
              Ganti Dokumen
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleExtractSelected()}
              disabled={selectedCandidates.length === 0}
            >
              <Sparkles className="h-4 w-4" />
              <span>Ekstrak Jadwal ({selectedCandidates.length} Kelas)</span>
            </Button>
          </>
        ) : step === 'preview' ? (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setErrorMsg('');
                setStep('select_classes');
              }}
              disabled={saving}
            >
              Pilih Kelas Lain
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleConfirmSave()}
              disabled={saving}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : `Konfirmasi & Simpan (${resultsByClass.length} Kelas)`}
              </span>
            </Button>
          </>
        ) : null
      }
    >
      {step === 'upload' && (
        <div className="space-y-4">
          {!isOnline && (
            <div className="flex items-start gap-2.5 rounded-[var(--cm-radius-md)] border border-[var(--cm-warning)]/40 bg-[var(--cm-warning-soft)] p-3 text-xs text-[var(--cm-warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Anda sedang offline. Fitur AI Scan membutuhkan koneksi internet untuk membaca dokumen jadwal.
              </span>
            </div>
          )}

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--cm-text-secondary)]">
              Unggah Foto atau PDF Jadwal Sekolah *
            </span>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-[var(--cm-radius-lg)] border-2 border-dashed border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 px-6 py-10 text-center transition-colors hover:border-[var(--cm-accent)] hover:bg-[var(--cm-bg-hover)]/40">
              <FileUp className="mb-2.5 h-9 w-9 text-[var(--cm-accent-text)]" />
              <span className="text-sm font-medium text-[var(--cm-text-primary)]">
                {file ? file.name : 'Pilih foto (JPG, PNG, WEBP) atau PDF jadwal'}
              </span>
              <span className="mt-1 max-w-md text-xs text-[var(--cm-text-secondary)]">
                Mendukung format nama kelas apa pun (X.1, XII IPA 2, 7A, Grade 10, Kelas Reguler A, dan lainnya). Anda dapat memilih kelas yang terdeteksi sebelum jadwal diekstrak.
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  setDocumentToken(null);
                  setTeacherLegend([]);
                  setErrorMsg('');
                }}
                className="hidden"
              />
            </label>
          </div>

          {errorMsg && (
            <p className="rounded-lg bg-[var(--cm-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--cm-danger)]">
              {errorMsg}
            </p>
          )}
        </div>
      )}

      {step === 'detecting' && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="relative mb-5 h-24 w-20 overflow-hidden rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg-input)]">
            <div className="cm-scan-line h-1/3 w-full bg-gradient-to-b from-transparent via-[var(--cm-accent)]/40 to-transparent" />
          </div>
          <h3 className="font-display text-base font-semibold text-[var(--cm-text-primary)]">
            Menganalisis Dokumen Jadwal...
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[var(--cm-text-secondary)]">
            Mendeteksi daftar kelas yang tersedia di dokumen tanpa membuat kelas secara otomatis.
          </p>
        </div>
      )}

      {step === 'select_classes' && (
        <div className="space-y-4">
          <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-accent)]/35 bg-[var(--cm-accent-soft)] p-3 text-xs text-[var(--cm-text-primary)]">
            <strong>Pilih Kelas yang Ingin Ditambahkan atau Diperbarui</strong>
            <p className="mt-0.5 text-[var(--cm-text-secondary)]">
              Centang satu atau beberapa kelas (maks. 12 kelas sekaligus).
              {teacherLegend.length > 0
                ? ` Sebanyak ${teacherLegend.length} kode guru dan mata pelajaran terdeteksi otomatis untuk menerjemahkan tabel kode.`
                : ' Kelas yang sudah terdaftar tidak akan diduplikasi—jadwalnya akan diperbarui.'}
            </p>
          </div>

          {unreadableNotes.length > 0 && (
            <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-warning)]/40 bg-[var(--cm-warning-soft)] p-3 text-xs text-[var(--cm-warning)]">
              <strong>Catatan Dokumen:</strong>
              <ul className="mt-1 list-disc pl-4">
                {unreadableNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          {candidates.length === 0 ? (
            <div className="rounded-[var(--cm-radius-md)] border border-dashed border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 p-4 text-center text-xs text-[var(--cm-text-secondary)]">
              Tidak ada nama kelas yang terbaca jelas dari dokumen ini. Anda dapat mengetik nama kelas secara manual di bawah untuk melanjutkan ekstraksi.
            </div>
          ) : (
            <div className="space-y-2">
              {candidates.length > 1 && (
                <div className="flex items-center justify-between text-xs text-[var(--cm-text-secondary)]">
                  <span>
                    {selectedCandidates.length} dari {candidates.length} kelas dipilih
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const allSelected =
                        candidates.length > 0 &&
                        candidates.every((c) => c.selected);
                      setCandidates((prev) =>
                        prev.map((c, idx) => ({
                          ...c,
                          selected: !allSelected && idx < 12,
                        }))
                      );
                    }}
                    className="font-medium text-[var(--cm-accent-text)] hover:underline"
                  >
                    {candidates.every((c) => c.selected)
                      ? 'Hapus Semua Pilihan'
                      : 'Pilih Semua'}
                  </button>
                </div>
              )}

              {candidates.map((item) => {
                const matchedExisting = existingClassByKey.get(
                  normalizeClassNameKey(item.name)
                );
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col gap-2 rounded-[var(--cm-radius-md)] border p-3 sm:flex-row sm:items-center sm:justify-between ${
                      item.selected
                        ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]/45'
                        : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)]/35'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          setCandidates((prev) =>
                            prev.map((c) =>
                              c.id === item.id
                                ? {...c, selected: e.target.checked}
                                : c
                            )
                          )
                        }
                        className="mt-2 h-4 w-4 shrink-0 accent-[var(--cm-accent)] sm:mt-0"
                      />
                      <div className="min-w-0 flex-1">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            setCandidates((prev) =>
                              prev.map((c) =>
                                c.id === item.id
                                  ? {...c, name: e.target.value}
                                  : c
                              )
                            )
                          }
                          aria-label="Ubah nama kelas"
                          className="min-h-[36px] w-full max-w-xs rounded-[var(--cm-radius-sm)] border border-[var(--cm-border)] bg-[var(--cm-bg-card)] px-2.5 text-sm font-medium text-[var(--cm-text-primary)] focus:border-[var(--cm-accent)] focus:outline-none"
                        />
                        {item.note && (
                          <p className="mt-1 truncate text-[11px] text-[var(--cm-text-secondary)]">
                            {item.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span
                        className={`text-xs font-medium ${
                          matchedExisting
                            ? 'text-[var(--cm-warning)]'
                            : 'text-[var(--cm-success)]'
                        }`}
                      >
                        {matchedExisting
                          ? `Sudah terdaftar ("${matchedExisting}") · perbarui jadwal`
                          : 'Kelas baru · akan ditambahkan'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCandidates((prev) =>
                            prev.filter((c) => c.id !== item.id)
                          )
                        }
                        aria-label={`Hapus ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--cm-text-secondary)] hover:bg-[var(--cm-danger-soft)] hover:text-[var(--cm-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add missed class manually */}
          <div className="flex flex-col gap-2 border-t border-[var(--cm-border-subtle)] pt-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-[var(--cm-text-secondary)]">
                Tambah Nama Kelas Manual (jika tidak terdeteksi atau dokumen hanya berisi 1 kelas tanpa label)
              </label>
              <input
                type="text"
                value={manualClassInput}
                onChange={(e) => setManualClassInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addManualCandidate();
                  }
                }}
                placeholder="Contoh: XI Bahasa, 7A, atau Grade 10"
                className="min-h-[40px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 text-sm text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:border-[var(--cm-accent)] focus:outline-none"
              />
            </div>
            <Button variant="secondary" onClick={addManualCandidate}>
              <Plus className="h-4 w-4" />
              <span>Tambah ke Pilihan</span>
            </Button>
          </div>

          {errorMsg && (
            <p className="rounded-lg bg-[var(--cm-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--cm-danger)]">
              {errorMsg}
            </p>
          )}
        </div>
      )}

      {step === 'scanning' && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="relative mb-5 h-24 w-20 overflow-hidden rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg-input)]">
            <div className="cm-scan-line h-1/3 w-full bg-gradient-to-b from-transparent via-[var(--cm-accent)]/40 to-transparent" />
          </div>
          <h3 className="font-display text-base font-semibold text-[var(--cm-text-primary)]">
            Mengekstrak Jadwal {selectedCandidates.length} Kelas Secara Paralel...
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[var(--cm-text-secondary)]">
            Membaca jadwal{' '}
            {selectedCandidates.map((c) => c.name).join(', ')}, menerjemahkan kode guru & mapel, serta menyesuaikan jam khusus tiap hari.
          </p>
        </div>
      )}

      {step === 'preview' && activeResult && (
        <div className="space-y-4">
          <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-accent)]/35 bg-[var(--cm-accent-soft)] p-3 text-xs text-[var(--cm-text-primary)]">
            <strong>Pratinjau Hasil Ekstraksi</strong>
            <p className="mt-0.5 text-[var(--cm-text-secondary)]">
              Koreksi jadwal sebelum disimpan. Kelas yang belum terdaftar akan otomatis dibuat, dan kelas yang sudah ada akan diperbarui jadwalnya tanpa duplikasi.
            </p>
          </div>

          {/* Class switcher tabs */}
          {resultsByClass.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {resultsByClass.map((res) => {
                const isActive = res.className === activeResult.className;
                const isExisting = existingClassByKey.has(
                  normalizeClassNameKey(res.className)
                );
                return (
                  <button
                    key={res.className}
                    type="button"
                    onClick={() => setActivePreviewClass(res.className)}
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-[var(--cm-radius-md)] border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] text-[var(--cm-accent-text)]'
                        : 'border-[var(--cm-border)] bg-[var(--cm-bg-card)] text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)]'
                    }`}
                  >
                    <span>{res.className}</span>
                    <span className="font-mono-tabular opacity-75">
                      ({res.items.length})
                    </span>
                    <span className="text-[10px] opacity-80">
                      {isExisting ? '· Perbarui' : '· Baru'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {unreadableNotes.length > 0 && (
            <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-warning)]/40 bg-[var(--cm-warning-soft)] p-3 text-xs text-[var(--cm-warning)]">
              <strong>Catatan Bagian Kurang Jelas:</strong>
              <ul className="mt-1 list-disc pl-4">
                {unreadableNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          {activeConflicts.length > 0 && (
            <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-danger)]/40 bg-[var(--cm-danger-soft)] p-3 text-xs text-[var(--cm-danger)]">
              <strong>Potensi Konflik Waktu ({activeResult.className}):</strong>
              <ul className="mt-1 list-disc pl-4">
                {activeConflicts.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          {errorMsg && (
            <p className="rounded-lg bg-[var(--cm-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--cm-danger)]">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--cm-text-secondary)]">
              {activeResult.items.length} sesi ditemukan untuk{' '}
              <strong className="text-[var(--cm-text-primary)]">
                {activeResult.className}
              </strong>
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => addManualDraft(activeResult.className)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Baris Manual</span>
            </Button>
          </div>

          {activeResult.items.length === 0 ? (
            <div className="rounded-[var(--cm-radius-md)] border border-dashed border-[var(--cm-border)] p-6 text-center text-xs text-[var(--cm-text-secondary)]">
              Belum ada sesi pelajaran untuk kelas ini. Klik &ldquo;Tambah Baris Manual&rdquo; jika ingin mengisinya sekarang.
            </div>
          ) : (
            <div className="space-y-3">
              {activeResult.items.map((item) => (
                <div
                  key={item.tempId}
                  className={`rounded-[var(--cm-radius-md)] border p-3 ${
                    item.needsReview
                      ? 'border-[var(--cm-warning)]/60 bg-[var(--cm-warning-soft)]/40'
                      : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)]/35'
                  }`}
                >
                  {item.needsReview && (
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[var(--cm-warning)]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>
                        {item.reviewReason ||
                          'Tingkat keyakinan rendah / kode guru perlu diperiksa'}
                      </span>
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <CustomSelect
                        value={item.day}
                        onChange={(val) =>
                          updateDraft(activeResult.className, item.tempId, {
                            day: val as DayOfWeek,
                          })
                        }
                        options={DAYS_OF_WEEK.map((d) => ({
                          value: d,
                          label: d,
                        }))}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="time"
                        value={item.startTime}
                        onChange={(e) =>
                          updateDraft(activeResult.className, item.tempId, {
                            startTime: e.target.value,
                          })
                        }
                        className="min-h-[42px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-2.5 text-xs text-[var(--cm-text-primary)]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="time"
                        value={item.endTime}
                        onChange={(e) =>
                          updateDraft(activeResult.className, item.tempId, {
                            endTime: e.target.value,
                          })
                        }
                        className="min-h-[42px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-2.5 text-xs text-[var(--cm-text-primary)]"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={item.subjectName}
                        onChange={(e) =>
                          updateDraft(activeResult.className, item.tempId, {
                            subjectName: e.target.value,
                          })
                        }
                        placeholder="Nama pelajaran"
                        className="min-h-[42px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 text-sm text-[var(--cm-text-primary)]"
                      />
                    </div>
                  </div>

                  <div className="mt-2 grid gap-2 sm:grid-cols-12 sm:items-center">
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        value={item.teacher}
                        onChange={(e) =>
                          updateDraft(activeResult.className, item.tempId, {
                            teacher: e.target.value,
                            needsReview: false,
                          })
                        }
                        placeholder="Nama guru / kode"
                        className="min-h-[38px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 text-xs text-[var(--cm-text-primary)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={item.room}
                        onChange={(e) =>
                          updateDraft(activeResult.className, item.tempId, {
                            room: e.target.value,
                          })
                        }
                        placeholder="Ruang"
                        className="min-h-[38px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 text-xs text-[var(--cm-text-primary)]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
                      <label className="flex items-center gap-1.5 text-xs text-[var(--cm-text-secondary)]">
                        <input
                          type="checkbox"
                          checked={item.isBreak}
                          onChange={(e) =>
                            updateDraft(activeResult.className, item.tempId, {
                              isBreak: e.target.checked,
                              isSpecialEvent: false,
                            })
                          }
                          className="accent-[var(--cm-accent)]"
                        />
                        Istirahat
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-[var(--cm-text-secondary)]">
                        <input
                          type="checkbox"
                          checked={item.isSpecialEvent}
                          onChange={(e) =>
                            updateDraft(activeResult.className, item.tempId, {
                              isSpecialEvent: e.target.checked,
                              isBreak: false,
                            })
                          }
                          className="accent-[var(--cm-accent)]"
                        />
                        Kegiatan
                      </label>
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() =>
                          deleteDraft(activeResult.className, item.tempId)
                        }
                        aria-label="Hapus baris"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-danger-soft)] hover:text-[var(--cm-danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
