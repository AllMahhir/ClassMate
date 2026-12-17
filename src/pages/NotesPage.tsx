import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  FileText,
  GraduationCap,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {ClassFormModal} from '../components/modals/ClassFormModal';
import {Button, Card, EmptyState} from '../components/ui/Primitives';
import {useClassMate} from '../context/ClassMateContext';
import {getAttachmentBlob} from '../services/indexedDb';
import type {NoteSaveState} from '../types/classmate';

interface NotesPageProps {
  openCreateTrigger?: number;
  highlightId?: string;
}

export const NotesPage: React.FC<NotesPageProps> = ({
  openCreateTrigger,
  highlightId,
}) => {
  const {
    activeClass,
    activeNotes: notes,
    attachments,
    isOnline,
    saveNote,
    deleteNote,
    addAttachment,
    pushToast,
  } = useClassMate();

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageIds, setImageIds] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<NoteSaveState>('saved');
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>({});

  const activeNoteIdRef = useRef<string | null>(null);
  const debounceRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);

  // Reset editor state cleanly when activeClass changes so notes never bleed across classes
  useEffect(() => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    dirtyRef.current = false;
    setSelectedId(null);
    activeNoteIdRef.current = null;
    setTitle('');
    setContent('');
    setImageIds([]);
    setSearch('');
  }, [activeClass?.id]);

  const sortedNotes = useMemo(
    () =>
      [...notes]
        .filter((n) => {
          if (!search.trim()) return true;
          const q = search.trim().toLowerCase();
          return (
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [notes, search]
  );

  // Select first note on initial load if none selected
  useEffect(() => {
    if (!selectedId && sortedNotes.length > 0) {
      const first = sortedNotes[0];
      setSelectedId(first.id);
      activeNoteIdRef.current = first.id;
      setTitle(first.title);
      setContent(first.content);
      setImageIds(first.imageIds || []);
      setSaveState(first.pendingSync && !isOnline ? 'pending_sync' : 'saved');
    }
  }, [sortedNotes, selectedId, isOnline]);

  useEffect(() => {
    if (highlightId) {
      const target = notes.find((n) => n.id === highlightId);
      if (target) {
        setSelectedId(target.id);
        activeNoteIdRef.current = target.id;
        setTitle(target.title);
        setContent(target.content);
        setImageIds(target.imageIds || []);
      }
    }
  }, [highlightId, notes]);

  // Load offline image object URLs for active note
  useEffect(() => {
    let mounted = true;
    const createdUrls: string[] = [];

    (async () => {
      const map: Record<string, string> = {};
      for (const id of imageIds) {
        const blobRec = await getAttachmentBlob(id);
        if (blobRec) {
          const url = URL.createObjectURL(blobRec.blob);
          createdUrls.push(url);
          map[id] = url;
        } else {
          const meta = attachments.find((a) => a.id === id);
          if (meta?.downloadUrl) {
            map[id] = meta.downloadUrl;
          }
        }
      }
      if (mounted) {
        setImagePreviews(map);
      }
    })();

    return () => {
      mounted = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [imageIds, attachments]);

  const handleCreateNote = async () => {
    if (!activeClass) {
      setClassModalOpen(true);
      return;
    }
    const created = await saveNote({
      title: '',
      content: '',
      imageIds: [],
    });
    setSelectedId(created.id);
    activeNoteIdRef.current = created.id;
    setTitle('');
    setContent('');
    setImageIds([]);
    setSaveState(isOnline ? 'saved' : 'pending_sync');
  };

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0 && activeClass) {
      void handleCreateNote();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateTrigger, activeClass]);

  const selectNote = (noteId: string) => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    const found = notes.find((n) => n.id === noteId);
    if (!found) return;
    dirtyRef.current = false;
    setSelectedId(found.id);
    activeNoteIdRef.current = found.id;
    setTitle(found.title);
    setContent(found.content);
    setImageIds(found.imageIds || []);
    setSaveState(found.pendingSync && !isOnline ? 'pending_sync' : 'saved');
  };

  const triggerAutosave = (
    nextTitle: string,
    nextContent: string,
    nextImages: string[]
  ) => {
    if (!activeNoteIdRef.current) return;
    const targetId = activeNoteIdRef.current;
    dirtyRef.current = true;
    setSaveState('saving');
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(async () => {
      try {
        await saveNote(
          {title: nextTitle, content: nextContent, imageIds: nextImages},
          targetId
        );
        dirtyRef.current = false;
        setSaveState(navigator.onLine ? 'saved' : 'pending_sync');
      } catch {
        setSaveState('error');
      }
    }, 550);
  };

  const handleImageAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    if (!file.type.startsWith('image/')) {
      pushToast({
        title: 'Hanya file gambar yang dapat disisipkan ke catatan.',
        variant: 'warning',
      });
      return;
    }
    try {
      const meta = await addAttachment(file, selectedId, 'note');
      const nextImages = [...imageIds, meta.id];
      setImageIds(nextImages);
      await saveNote({title, content, imageIds: nextImages}, selectedId);
      setSaveState(navigator.onLine ? 'saved' : 'pending_sync');
    } catch (err) {
      pushToast({
        title:
          err instanceof Error ? err.message : 'Gagal menambahkan gambar.',
        variant: 'danger',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleDeleteCurrent = async () => {
    if (!selectedId) return;
    const idToDelete = selectedId;
    setSelectedId(null);
    activeNoteIdRef.current = null;
    setTitle('');
    setContent('');
    setImageIds([]);
    await deleteNote(idToDelete);
  };

  const saveIndicator =
    saveState === 'saving' ? (
      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--cm-text-secondary)]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Menyimpan...
      </span>
    ) : saveState === 'pending_sync' ? (
      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--cm-warning)]">
        <Clock className="h-3.5 w-3.5" />
        Menunggu sinkronisasi
      </span>
    ) : saveState === 'error' ? (
      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--cm-danger)]">
        <AlertTriangle className="h-3.5 w-3.5" />
        Gagal menyimpan
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--cm-success)]">
        <Check className="h-3.5 w-3.5" />
        Tersimpan
      </span>
    );

  if (!activeClass) {
    return (
      <div className="cm-animate-fade-in space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Catatan Sekolah
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Tambahkan kelas terlebih dahulu untuk menyimpan catatan terpisah per kelas.
          </p>
        </div>

        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Belum ada kelas aktif"
          description="Buat kelas pertama Anda agar catatan pelajaran dan ringkasan materi tersimpan khusus untuk kelas tersebut."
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
    <div className="cm-animate-fade-in space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--cm-text-primary)]">
            Catatan Sekolah · {activeClass.name}
          </h2>
          <p className="text-xs text-[var(--cm-text-secondary)]">
            Tersimpan otomatis secara lokal terlebih dahulu, tetap berfungsi saat offline.
          </p>
        </div>

        <Button variant="primary" onClick={() => void handleCreateNote()}>
          <Plus className="h-4 w-4" />
          <span>Catatan Baru</span>
        </Button>
      </div>

      {notes.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="Belum ada catatan"
          description="Buat catatan pelajaran, ringkasan materi, atau daftar ide tugas kapan saja—bahkan tanpa koneksi internet."
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleCreateNote()}
            >
              <Plus className="h-4 w-4" />
              <span>Buat Catatan Pertama</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Notes Sidebar List */}
          <Card className="flex flex-col p-3 lg:col-span-4">
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cm-text-secondary)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari catatan..."
                className="min-h-[38px] w-full rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] pl-9 pr-3 text-xs text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:border-[var(--cm-accent)] focus:outline-none"
              />
            </div>

            <div className="max-h-[420px] space-y-1 overflow-y-auto lg:max-h-[560px]">
              {sortedNotes.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--cm-text-secondary)]">
                  Tidak ada catatan cocok
                </p>
              ) : (
                sortedNotes.map((n) => {
                  const isActive = n.id === selectedId;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => selectNote(n.id)}
                      className={`w-full rounded-[var(--cm-radius-md)] px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text-primary)]'
                          : 'hover:bg-[var(--cm-bg-hover)]'
                      }`}
                    >
                      <div className="truncate text-sm font-semibold text-[var(--cm-text-primary)]">
                        {n.title || 'Catatan tanpa judul'}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-[var(--cm-text-secondary)]">
                        {n.content.slice(0, 70) || 'Belum ada isi'}
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--cm-text-muted)]">
                        {new Date(n.updatedAt).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </Card>

          {/* Note Editor */}
          <Card className="flex min-h-[420px] flex-col p-5 lg:col-span-8">
            {!selectedId ? (
              <div className="flex flex-1 items-center justify-center text-sm text-[var(--cm-text-secondary)]">
                Pilih catatan di sebelah kiri atau buat catatan baru.
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cm-border-subtle)] pb-3">
                  <div>{saveIndicator}</div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 py-1.5 text-xs font-medium text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-hover)]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Sisipkan Gambar</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageAdd}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCurrent()}
                      aria-label="Hapus catatan ini"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cm-text-secondary)] hover:bg-[var(--cm-danger-soft)] hover:text-[var(--cm-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    const next = e.target.value;
                    setTitle(next);
                    triggerAutosave(next, content, imageIds);
                  }}
                  placeholder="Judul catatan..."
                  className="mb-3 w-full bg-transparent font-display text-lg font-bold text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:outline-none"
                />

                <textarea
                  value={content}
                  onChange={(e) => {
                    const next = e.target.value;
                    setContent(next);
                    triggerAutosave(title, next, imageIds);
                  }}
                  placeholder="Tulis catatan pelajaran di sini..."
                  className="min-h-[260px] w-full flex-1 resize-none bg-transparent text-sm leading-relaxed text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:outline-none"
                />

                {imageIds.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--cm-border-subtle)] pt-4 sm:grid-cols-3">
                    {imageIds.map((imgId) => {
                      const src = imagePreviews[imgId];
                      return (
                        <div
                          key={imgId}
                          className="group relative overflow-hidden rounded-lg border border-[var(--cm-border)] bg-[var(--cm-bg-input)]"
                        >
                          {src ? (
                            <img
                              src={src}
                              alt="Lampiran catatan"
                              referrerPolicy="no-referrer"
                              className="h-32 w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-32 items-center justify-center text-xs text-[var(--cm-text-secondary)]">
                              Gambar offline belum diunduh
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const next = imageIds.filter((id) => id !== imgId);
                              setImageIds(next);
                              triggerAutosave(title, content, next);
                            }}
                            aria-label="Hapus gambar"
                            className="absolute right-1.5 top-1.5 rounded-md bg-black/65 p-1 text-white opacity-90 hover:bg-black"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
