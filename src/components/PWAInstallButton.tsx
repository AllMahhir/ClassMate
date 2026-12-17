import React, {useState} from 'react';
import {Download, Share, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {Button, Modal} from './ui/Primitives';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <Button
        variant="secondary"
        size={compact ? 'sm' : 'md'}
        onClick={() => void install()}
        className="w-full justify-start"
      >
        <Download className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
        <span>Pasang Aplikasi</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          variant="secondary"
          size={compact ? 'sm' : 'md'}
          onClick={() => setShowIOSGuide(true)}
          className="w-full justify-start"
        >
          <Smartphone className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
          <span>Pasang di iOS</span>
        </Button>

        <Modal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Pasang ClassMate di iPhone / iPad"
          subtitle="Tambahkan ke Layar Utama untuk mode layar penuh dan akses offline"
          maxWidth="sm"
          footer={
            <Button variant="primary" onClick={() => setShowIOSGuide(false)}>
              Mengerti
            </Button>
          }
        >
          <ol className="space-y-3 text-sm text-[var(--cm-text-primary)]">
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--cm-accent-soft)] font-mono-tabular text-xs font-semibold text-[var(--cm-accent-text)]">
                1
              </span>
              <span>
                Ketuk ikon <strong className="inline-flex items-center gap-1"><Share className="inline h-3.5 w-3.5" /> Bagikan</strong> pada bilah bawah Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--cm-accent-soft)] font-mono-tabular text-xs font-semibold text-[var(--cm-accent-text)]">
                2
              </span>
              <span>
                Gulir ke bawah dan pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--cm-accent-soft)] font-mono-tabular text-xs font-semibold text-[var(--cm-accent-text)]">
                3
              </span>
              <span>
                Ketuk <strong>Tambah</strong>. ClassMate akan terbuka seperti aplikasi mandiri tanpa bilah browser.
              </span>
            </li>
          </ol>
        </Modal>
      </>
    );
  }

  return null;
};
