import React from 'react';
import {AlertTriangle} from 'lucide-react';
import {useClassMate} from '../context/ClassMateContext';
import {Button, Modal} from './ui/Primitives';

interface ConflictModalProps {
  open: boolean;
  onClose: () => void;
}

export const ConflictModal: React.FC<ConflictModalProps> = ({open, onClose}) => {
  const {conflicts, resolveConflict} = useClassMate();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Konflik Sinkronisasi Terdeteksi"
      subtitle="Data yang sama berubah di perangkat ini dan di cloud. Pilih versi yang ingin dipertahankan."
      maxWidth="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      {conflicts.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--cm-text-secondary)]">
          Semua konflik sudah diselesaikan.
        </p>
      ) : (
        <div className="space-y-4">
          {conflicts.map((c) => (
            <div
              key={c.id}
              className="rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/50 p-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--cm-text-primary)]">
                <AlertTriangle className="h-4 w-4 text-[var(--cm-warning)]" />
                <span>{c.title}</span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-card)] p-3">
                  <div className="text-xs font-semibold text-[var(--cm-text-primary)]">
                    Versi Perangkat Ini
                  </div>
                  <div className="mt-1 text-xs text-[var(--cm-text-secondary)]">
                    Diubah:{' '}
                    {new Date(c.localUpdatedAt).toLocaleString('id-ID')}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => void resolveConflict(c.id, 'local')}
                  >
                    Pertahankan Versi Lokal
                  </Button>
                </div>
                <div className="rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-card)] p-3">
                  <div className="text-xs font-semibold text-[var(--cm-text-primary)]">
                    Versi Cloud
                  </div>
                  <div className="mt-1 text-xs text-[var(--cm-text-secondary)]">
                    Diubah:{' '}
                    {new Date(c.remoteUpdatedAt).toLocaleString('id-ID')}
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => void resolveConflict(c.id, 'remote')}
                  >
                    Gunakan Versi Cloud
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};
