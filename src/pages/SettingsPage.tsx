import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  GraduationCap,
  History,
  Info,
  Moon,
  Plus,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {AIImportTasksModal} from '../components/modals/AIImportTasksModal';
import {AIScanScheduleModal} from '../components/modals/AIScanScheduleModal';
import {ClassFormModal} from '../components/modals/ClassFormModal';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {BrandLogo} from '../components/ui/BrandLogo';
import {CustomSelect} from '../components/ui/CustomSelect';
import {Button, Card, Input, Modal} from '../components/ui/Primitives';
import {useClassMate} from '../context/ClassMateContext';
import {getStorageSummary} from '../services/indexedDb';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendLocalNotification,
} from '../services/notificationService';
import type {
  ClassMateBackupPayload,
  HistoryEntry,
  NavTab,
} from '../types/classmate';
import {formatBytes} from '../utils/scheduleUtils';

const LEAD_TIME_OPTIONS = [
  {value: '5', label: '5 menit sebelumnya'},
  {value: '10', label: '10 menit sebelumnya'},
  {value: '15', label: '15 menit sebelumnya'},
  {value: '30', label: '30 menit sebelumnya'},
  {value: 'custom', label: 'Pengingat khusus'},
];

const ENTITY_LABELS: Record<HistoryEntry['entityType'], string> = {
  class: 'Kelas',
  schedule: 'Jadwal',
  task: 'Tugas',
  note: 'Catatan',
  subject: 'Mapel',
  event: 'Agenda',
};

const ACTION_LABELS: Record<HistoryEntry['action'], string> = {
  created: 'Dibuat',
  updated: 'Diedit',
  deleted: 'Dihapus',
  restored: 'Dipulihkan',
};

interface SettingsPageProps {
  onNavigate?: (tab: NavTab) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({onNavigate}) => {
  const {
    uid,
    authStatus,
    isOnline,
    settings,
    classes,
    allClasses,
    activeClass,
    setTheme,
    updateSettings,
    history,
    attachments,
    openAttachment,
    removeAttachment,
    restoreHistoryEntry,
    buildBackupPayload,
    applyBackupPayload,
    connectGoogleFallback,
    pushToast,
    firebaseProjectInfo,
  } = useClassMate();

  const [scanOpen, setScanOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);

  // Notifications
  const [notifPerm, setNotifPerm] = useState(getNotificationPermission());
  const isPresetLead = ['5', '10', '15', '30'].includes(
    String(settings.reminderLeadMinutes)
  );
  const [leadSelect, setLeadSelect] = useState(
    isPresetLead ? String(settings.reminderLeadMinutes) : 'custom'
  );
  const [customMinutes, setCustomMinutes] = useState(
    String(settings.reminderLeadMinutes)
  );

  // Storage summary
  const [storageSummary, setStorageSummary] = useState({
    totalBytes: 0,
    attachmentBytes: 0,
    attachmentCount: 0,
    recordCount: 0,
  });

  // Backup & Restore
  const [includeAttInBackup, setIncludeAttInBackup] = useState(true);
  const [restorePreview, setRestorePreview] =
    useState<ClassMateBackupPayload | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(false);

  // Device Transfer
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTab, setTransferTab] = useState<'send' | 'receive'>('send');
  const [generatedCode, setGeneratedCode] = useState('');
  const [codeExpiresAt, setCodeExpiresAt] = useState<number | null>(null);
  const [claimCodeInput, setClaimCodeInput] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferPreview, setTransferPreview] =
    useState<ClassMateBackupPayload | null>(null);

  // History Restore Confirmation
  const [historyConfirm, setHistoryConfirm] = useState<HistoryEntry | null>(
    null
  );

  useEffect(() => {
    void getStorageSummary().then(setStorageSummary);
  }, [attachments, history]);

  const handleToggleReminders = async (enable: boolean) => {
    if (enable) {
      const perm = await requestNotificationPermission();
      setNotifPerm(perm);
      if (perm === 'denied') {
        pushToast({
          title: 'Izin notifikasi diblokir browser',
          description:
            'Aktifkan izin notifikasi di pengaturan situs browser Anda.',
          variant: 'warning',
        });
        return;
      }
      if (perm === 'granted') {
        await sendLocalNotification(
          'Pengingat ClassMate Aktif',
          `Anda akan diingatkan ${settings.reminderLeadMinutes} menit sebelum jadwal & agenda.`,
          'cm_test_notif'
        );
      }
    }
    await updateSettings({remindersEnabled: enable});
  };

  const handleExportBackup = async () => {
    const payload = await buildBackupPayload(includeAttInBackup);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `classmate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast({
      title: 'File backup berhasil dibuat',
      variant: 'success',
    });
  };

  const handleBackupFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ClassMateBackupPayload;
      if (
        parsed.app !== 'ClassMate' ||
        (parsed.schemaVersion !== 1 && parsed.schemaVersion !== 2)
      ) {
        throw new Error('File bukan backup ClassMate yang valid.');
      }
      setRestorePreview(parsed);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'File backup gagal dibaca.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePreview) return;
    setRestoring(true);
    try {
      await applyBackupPayload(restorePreview);
      setRestorePreview(null);
      pushToast({
        title: 'Data berhasil dipulihkan dari backup',
        variant: 'success',
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleCreateTransferCode = async () => {
    if (!isOnline) {
      pushToast({
        title: 'Transfer perangkat membutuhkan koneksi internet',
        variant: 'warning',
      });
      return;
    }
    setTransferBusy(true);
    try {
      const payload = await buildBackupPayload(false);
      const resp = await fetch('/api/transfer/create', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({payload}),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal membuat kode.');
      setGeneratedCode(data.code);
      setCodeExpiresAt(data.expiresAt);
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Gagal membuat kode transfer.',
        variant: 'danger',
      });
    } finally {
      setTransferBusy(false);
    }
  };

  const handleClaimTransferCode = async () => {
    if (!isOnline) {
      pushToast({
        title: 'Klaim kode transfer membutuhkan koneksi internet',
        variant: 'warning',
      });
      return;
    }
    setTransferBusy(true);
    try {
      const resp = await fetch('/api/transfer/claim', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code: claimCodeInput.trim().toUpperCase()}),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Kode transfer tidak valid.');
      setTransferPreview(data.payload as ClassMateBackupPayload);
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Gagal memverifikasi kode.',
        variant: 'danger',
      });
    } finally {
      setTransferBusy(false);
    }
  };

  return (
    <div className="cm-animate-fade-in space-y-6">
      {/* A. Appearance */}
      <Card className="p-5">
        <h2 className="font-display text-base font-bold text-[var(--cm-text-primary)]">
          A. Tampilan & Tema
        </h2>
        <p className="mt-0.5 text-xs text-[var(--cm-text-secondary)]">
          Pilih tema yang nyaman untuk belajar. Perubahan tersimpan otomatis di seluruh komponen.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void setTheme('light')}
            className={`flex items-center gap-3.5 rounded-[var(--cm-radius-md)] border p-4 text-left transition-all ${
              settings.theme === 'light'
                ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]'
                : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 hover:bg-[var(--cm-bg-hover)]'
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CCC9C1] bg-[#E9E7E2] text-[#292B30]">
              <Sun className="h-5 w-5 text-[#B78B5B]" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--cm-text-primary)]">
                Light Mode (Warm Neutral)
              </div>
              <div className="text-xs text-[var(--cm-text-secondary)]">
                Kertas hangat lembut yang nyaman dibaca siang hari
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void setTheme('dark')}
            className={`flex items-center gap-3.5 rounded-[var(--cm-radius-md)] border p-4 text-left transition-all ${
              settings.theme === 'dark'
                ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]'
                : 'border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 hover:bg-[var(--cm-bg-hover)]'
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#454B57] bg-[#242832] text-[#F1F2F5]">
              <Moon className="h-5 w-5 text-[#C79B68]" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--cm-text-primary)]">
                Dark Mode (Dark Neutral)
              </div>
              <div className="text-xs text-[var(--cm-text-secondary)]">
                Abu-abu gelap elegan dengan aksen tembaga
              </div>
            </div>
          </button>
        </div>
      </Card>

      {/* B & C. Schedule Management & Task Import */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="flex flex-col justify-between p-5">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--cm-text-primary)]">
              B. Manajemen Kelas &amp; Jadwal
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--cm-text-secondary)]">
              Pindai dokumen jadwal (foto atau PDF) agar AI mendeteksi nama kelas otomatis, atau tambah dan kelola kelas secara manual tanpa batasan format.
            </p>

            <div className="mt-4 rounded-[var(--cm-radius-md)] border border-[var(--cm-border-subtle)] bg-[var(--cm-bg-input)]/40 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--cm-text-primary)]">
                  {allClasses.length === 0
                    ? 'Belum ada kelas terdaftar'
                    : `${classes.length} kelas aktif (${allClasses.length} total)`}
                </span>
                {activeClass && (
                  <span className="text-[var(--cm-accent-text)] font-semibold">
                    Aktif: {activeClass.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--cm-border-subtle)] pt-4">
            <Button variant="primary" onClick={() => setScanOpen(true)}>
              <Sparkles className="h-4 w-4" />
              <span>Perbarui Jadwal</span>
            </Button>
            <Button variant="secondary" onClick={() => setClassModalOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Tambah Kelas</span>
            </Button>
            {onNavigate && (
              <Button variant="secondary" onClick={() => onNavigate('classes')}>
                <GraduationCap className="h-4 w-4" />
                <span>Kelola Kelas</span>
              </Button>
            )}
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--cm-text-primary)]">
              C. Impor Tugas
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--cm-text-secondary)]">
              Unggah foto papan tulis, PDF daftar tugas, atau tempel teks. AI akan menyiapkan preview agar Anda dapat memeriksa dan mengeditnya sebelum disimpan.
            </p>
          </div>

          <div className="mt-5 border-t border-[var(--cm-border-subtle)] pt-4">
            <Button variant="primary" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              <span>Impor Tugas</span>
            </Button>
          </div>
        </Card>
      </div>

      {/* D. Notifications */}
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--cm-text-primary)]">
              D. Pengingat & Notifikasi
            </h2>
            <p className="mt-0.5 text-xs text-[var(--cm-text-secondary)]">
              Pengingat lokal mengikuti zona waktu perangkat. Pengiriman notifikasi bergantung pada izin browser dan status perangkat.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={settings.remindersEnabled}
              onChange={(e) => void handleToggleReminders(e.target.checked)}
              className="h-4 w-4 accent-[var(--cm-accent)]"
            />
            <span className="text-sm font-medium text-[var(--cm-text-primary)]">
              Aktifkan Pengingat
            </span>
          </label>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <CustomSelect
            label="Waktu Pengingat Sebelum Kegiatan"
            value={leadSelect}
            onChange={(val) => {
              setLeadSelect(val);
              if (val !== 'custom') {
                const mins = Number(val);
                setCustomMinutes(val);
                void updateSettings({reminderLeadMinutes: mins});
              }
            }}
            options={LEAD_TIME_OPTIONS}
          />

          {leadSelect === 'custom' && (
            <div className="flex items-end gap-2">
              <Input
                label="Menit Sebelumnya (1–1440)"
                type="number"
                min={1}
                max={1440}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
              />
              <Button
                variant="secondary"
                onClick={() => {
                  const val = Math.min(
                    1440,
                    Math.max(1, Number(customMinutes) || 15)
                  );
                  void updateSettings({reminderLeadMinutes: val});
                  pushToast({
                    title: `Pengingat diatur ke ${val} menit sebelumnya`,
                    variant: 'success',
                  });
                }}
              >
                Terapkan
              </Button>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--cm-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Bell className="h-3.5 w-3.5" />
            Status izin browser:{' '}
            <strong className="text-[var(--cm-text-primary)]">
              {notifPerm === 'granted'
                ? 'Diizinkan'
                : notifPerm === 'denied'
                ? 'Diblokir'
                : notifPerm === 'unsupported'
                ? 'Tidak didukung'
                : 'Belum diminta'}
            </strong>
          </span>
        </div>
      </Card>

      {/* E. Data & Storage + History */}
      <Card className="p-5 space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-[var(--cm-text-primary)]">
            E. Data, Penyimpanan & Transfer Perangkat
          </h2>
          <p className="mt-0.5 text-xs text-[var(--cm-text-secondary)]">
            Total penyimpanan lokal: <strong className="tabular-nums text-[var(--cm-text-primary)]">{formatBytes(storageSummary.totalBytes)}</strong> · {storageSummary.recordCount} entri data · {storageSummary.attachmentCount} lampiran ({formatBytes(storageSummary.attachmentBytes)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => void handleExportBackup()}>
            <Download className="h-4 w-4" />
            <span>Buat Backup (.json)</span>
          </Button>

          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-4 py-2 text-sm font-medium text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]">
            <Upload className="h-4 w-4" />
            <span>Restore dari Backup</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleBackupFileSelect}
              className="hidden"
            />
          </label>

          <Button
            variant="primary"
            onClick={() => {
              setGeneratedCode('');
              setTransferPreview(null);
              setClaimCodeInput('');
              setTransferModalOpen(true);
            }}
          >
            <Smartphone className="h-4 w-4" />
            <span>Transfer ke Perangkat Lain</span>
          </Button>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--cm-text-secondary)]">
          <input
            type="checkbox"
            checked={includeAttInBackup}
            onChange={(e) => setIncludeAttInBackup(e.target.checked)}
            className="h-4 w-4 accent-[var(--cm-accent)]"
          />
          <span>Sertakan file lampiran offline berukuran kecil (&le; 3 MB) di arsip backup</span>
        </label>

        {restoreError && (
          <p className="rounded-lg bg-[var(--cm-danger-soft)] px-3 py-2 text-xs text-[var(--cm-danger)]">
            {restoreError}
          </p>
        )}

        {/* Attachments Manager */}
        {attachments.length > 0 && (
          <div className="border-t border-[var(--cm-border-subtle)] pt-4">
            <h3 className="text-xs font-semibold text-[var(--cm-text-primary)]">
              Lampiran Tersimpan Lokal ({attachments.length})
            </h3>
            <div className="mt-2 space-y-1.5">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/40 px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => void openAttachment(att)}
                    className="flex min-w-0 items-center gap-2 text-left hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--cm-accent-text)]" />
                    <span className="truncate font-medium text-[var(--cm-text-primary)]">
                      {att.fileName}
                    </span>
                    <span className="shrink-0 text-[var(--cm-text-secondary)]">
                      ({formatBytes(att.size)})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeAttachment(att.id)}
                    aria-label={`Hapus lampiran ${att.fileName}`}
                    className="text-[var(--cm-danger)] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 30-Day Change History & Restore */}
        <div className="border-t border-[var(--cm-border-subtle)] pt-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[var(--cm-accent-text)]" />
            <h3 className="text-xs font-semibold text-[var(--cm-text-primary)]">
              Riwayat Perubahan & Pemulihan (Retensi 30 Hari)
            </h3>
          </div>
          {history.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--cm-text-secondary)]">
              Belum ada riwayat perubahan yang tercatat.
            </p>
          ) : (
            <div className="mt-2.5 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {history.slice(0, 30).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--cm-border-subtle)] bg-[var(--cm-bg-input)]/35 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[var(--cm-text-primary)]">
                      {entry.entityTitle}
                    </div>
                    <div className="text-[11px] text-[var(--cm-text-secondary)]">
                      {ENTITY_LABELS[entry.entityType]} ·{' '}
                      {ACTION_LABELS[entry.action]} ·{' '}
                      {new Date(entry.timestamp).toLocaleString('id-ID')}
                    </div>
                  </div>
                  {(entry.beforeSnapshot || entry.afterSnapshot) && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setHistoryConfirm(entry)}
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Pulihkan</span>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* F. App Info & Firebase Identity */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-3.5">
          <BrandLogo size={44} />
          <div>
            <h2 className="font-display text-base font-bold text-[var(--cm-text-primary)]">
              ClassMate v1.7
            </h2>
            <p className="text-xs text-[var(--cm-text-secondary)]">
              Your school life, organized. Data disimpan secara privat per identitas perangkat.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton />
        </div>

        <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/45 p-3.5 text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[var(--cm-text-primary)]">
            <Cloud className="h-4 w-4 text-[var(--cm-accent-text)]" />
            <span>Status Identitas & Sinkronisasi Cloud</span>
          </div>
          <p className="text-[var(--cm-text-secondary)]">
            ID Perangkat:{' '}
            <code className="font-mono-tabular text-[var(--cm-text-primary)]">
              {uid || 'Menyiapkan...'}
            </code>
          </p>
          <p className="text-[var(--cm-text-secondary)]">
            Status Auth:{' '}
            <strong className="text-[var(--cm-text-primary)]">
              {authStatus === 'authenticated'
                ? 'Terhubung ke Firebase Auth'
                : authStatus === 'anonymous_disabled'
                ? 'Mode Lokal (Anonymous Auth belum diaktifkan di Firebase Console)'
                : 'Mode Offline Lokal'}
            </strong>
          </p>

          {authStatus === 'anonymous_disabled' && (
            <div className="mt-2 rounded-lg border border-[var(--cm-warning)]/40 bg-[var(--cm-warning-soft)] p-2.5 text-[var(--cm-warning)]">
              <p className="font-medium">
                Untuk sinkronisasi cloud otomatis tanpa login:
              </p>
              <p className="mt-0.5">
                Buka Firebase Console proyek <strong>{firebaseProjectInfo.projectId}</strong> → Authentication → Sign-in method → Aktifkan <strong>Anonymous</strong>. Atau hubungkan sementara dengan Google di bawah ini:
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2"
                onClick={() => void connectGoogleFallback()}
              >
                Hubungkan Cloud via Google
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-start gap-2 text-xs text-[var(--cm-text-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Privasi: Jadwal, tugas, dan catatan Anda hanya dapat diakses oleh identitas perangkat Anda sendiri dan tidak dibagikan ke pengguna lain.
          </span>
        </div>
      </Card>

      {/* Modals */}
      <AIScanScheduleModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
      />
      <AIImportTasksModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
      />
      <ClassFormModal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
      />

      {/* Restore Backup Preview Modal */}
      <Modal
        open={Boolean(restorePreview)}
        onClose={() => setRestorePreview(null)}
        title="Konfirmasi Restore Backup"
        subtitle="Periksa ringkasan isi backup sebelum mengganti data di perangkat ini."
        maxWidth="md"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRestorePreview(null)}
              disabled={restoring}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleConfirmRestore()}
              disabled={restoring}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{restoring ? 'Memulihkan...' : 'Terapkan Backup'}</span>
            </Button>
          </>
        }
      >
        {restorePreview && (
          <div className="space-y-3 text-xs text-[var(--cm-text-primary)]">
            <div className="rounded-lg bg-[var(--cm-bg-input)]/50 p-3 space-y-1">
              <div>
                Tanggal Backup:{' '}
                <strong>
                  {new Date(restorePreview.exportedAt).toLocaleString('id-ID')}
                </strong>
              </div>
              <div>Kelas: {restorePreview.classes?.length ?? 0}</div>
              <div>Mata Pelajaran: {restorePreview.subjects.length}</div>
              <div>Jadwal Pelajaran: {restorePreview.schedules.length}</div>
              <div>Tugas: {restorePreview.tasks.length}</div>
              <div>Catatan: {restorePreview.notes.length}</div>
              <div>Agenda Kalender: {restorePreview.events.length}</div>
              <div>Lampiran: {restorePreview.attachments?.length || 0}</div>
            </div>
            <p className="text-[var(--cm-warning)]">
              Perhatian: Menerapkan backup akan mengganti data aktif pada perangkat ini dengan isi file backup.
            </p>
          </div>
        )}
      </Modal>

      {/* Device Transfer Modal */}
      <Modal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Transfer Data ke Perangkat Lain"
        subtitle="Kode rahasia terenkripsi, berlaku 10 menit, dan hanya dapat digunakan satu kali."
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="flex rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] p-1">
            <button
              type="button"
              onClick={() => setTransferTab('send')}
              className={`flex-1 rounded-[var(--cm-radius-sm)] py-2 text-xs font-medium transition-colors ${
                transferTab === 'send'
                  ? 'bg-[var(--cm-bg-card)] text-[var(--cm-text-primary)] shadow-[var(--cm-shadow-sm)]'
                  : 'text-[var(--cm-text-secondary)]'
              }`}
            >
              Kirim dari Perangkat Ini
            </button>
            <button
              type="button"
              onClick={() => setTransferTab('receive')}
              className={`flex-1 rounded-[var(--cm-radius-sm)] py-2 text-xs font-medium transition-colors ${
                transferTab === 'receive'
                  ? 'bg-[var(--cm-bg-card)] text-[var(--cm-text-primary)] shadow-[var(--cm-shadow-sm)]'
                  : 'text-[var(--cm-text-secondary)]'
              }`}
            >
              Terima di Perangkat Ini
            </button>
          </div>

          {transferTab === 'send' ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--cm-text-secondary)]">
                Buat kode transfer satu kali untuk memindahkan jadwal, mapel, tugas, catatan, dan agenda ke perangkat baru secara aman.
              </p>
              {generatedCode ? (
                <div className="rounded-[var(--cm-radius-md)] border border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] p-4 text-center">
                  <div className="text-xs text-[var(--cm-text-secondary)]">
                    Kode Transfer Anda
                  </div>
                  <div className="mt-1 font-mono-tabular text-2xl font-bold tracking-wider text-[var(--cm-text-primary)]">
                    {generatedCode}
                  </div>
                  {codeExpiresAt && (
                    <div className="mt-1.5 inline-flex items-center gap-1 text-xs text-[var(--cm-text-secondary)]">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Berlaku hingga{' '}
                      {new Date(codeExpiresAt).toLocaleTimeString('id-ID')}
                    </div>
                  )}
                </div>
              ) : (
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => void handleCreateTransferCode()}
                  disabled={transferBusy}
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {transferBusy ? 'Membuat Kode...' : 'Buat Kode Transfer'}
                  </span>
                </Button>
              )}
            </div>
          ) : !transferPreview ? (
            <div className="space-y-3">
              <Input
                label="Masukkan Kode Transfer"
                value={claimCodeInput}
                onChange={(e) => setClaimCodeInput(e.target.value.toUpperCase())}
                placeholder="CM-XXXX-XXXX"
              />
              <Button
                variant="primary"
                className="w-full"
                onClick={() => void handleClaimTransferCode()}
                disabled={transferBusy || !claimCodeInput.trim()}
              >
                {transferBusy ? 'Memverifikasi...' : 'Klaim Data Transfer'}
              </Button>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg bg-[var(--cm-bg-input)]/50 p-3 space-y-1">
                <div className="font-semibold text-[var(--cm-text-primary)]">
                  Ringkasan Data Diterima:
                </div>
                <div>Kelas: {transferPreview.classes?.length ?? 0}</div>
                <div>Mapel: {transferPreview.subjects.length}</div>
                <div>Jadwal: {transferPreview.schedules.length}</div>
                <div>Tugas: {transferPreview.tasks.length}</div>
                <div>Catatan: {transferPreview.notes.length}</div>
                <div>Agenda: {transferPreview.events.length}</div>
              </div>
              <Button
                variant="primary"
                className="w-full"
                onClick={async () => {
                  await applyBackupPayload(transferPreview);
                  setTransferModalOpen(false);
                  pushToast({
                    title: 'Transfer data berhasil diterapkan',
                    variant: 'success',
                  });
                }}
              >
                Terapkan ke Perangkat Ini
              </Button>
            </div>
          )}
        </div>
      </Modal>

      {/* History Restore Confirmation Modal */}
      <Modal
        open={Boolean(historyConfirm)}
        onClose={() => setHistoryConfirm(null)}
        title="Konfirmasi Pemulihan Data"
        maxWidth="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setHistoryConfirm(null)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              onClick={async () => {
                if (!historyConfirm) return;
                const target = historyConfirm;
                setHistoryConfirm(null);
                await restoreHistoryEntry(target);
              }}
            >
              Ya, Pulihkan
            </Button>
          </>
        }
      >
        {historyConfirm && (
          <div className="space-y-2 text-xs text-[var(--cm-text-secondary)]">
            <div className="flex items-start gap-2 text-[var(--cm-warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Memulihkan entri ini akan mengembalikan versi sebelumnya untuk{' '}
                <strong className="text-[var(--cm-text-primary)]">
                  {historyConfirm.entityTitle}
                </strong>{' '}
                (aksi: {ACTION_LABELS[historyConfirm.action]}).
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
