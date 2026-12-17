import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckSquare,
  CloudOff,
  FileText,
  GraduationCap,
  Home,
  LayoutGrid,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Wifi,
} from 'lucide-react';
import {useClassMate} from '../context/ClassMateContext';
import type {NavTab} from '../types/classmate';
import {ConflictModal} from './ConflictModal';
import {GlobalSearchModal} from './GlobalSearchModal';
import {PWAInstallButton} from './PWAInstallButton';
import {BrandLogo} from './ui/BrandLogo';
import {CustomSelect} from './ui/CustomSelect';

interface LayoutProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab, highlightId?: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: Home},
  {id: 'classes', label: 'Kelola Kelas', shortLabel: 'Kelas', icon: GraduationCap},
  {id: 'schedule', label: 'Jadwal', shortLabel: 'Jadwal', icon: LayoutGrid},
  {id: 'tasks', label: 'Tugas', shortLabel: 'Tugas', icon: CheckSquare},
  {id: 'notes', label: 'Catatan', shortLabel: 'Catatan', icon: FileText},
  {id: 'calendar', label: 'Kalender', shortLabel: 'Kalender', icon: Calendar},
  {id: 'subjects', label: 'Mata Pelajaran', shortLabel: 'Mapel', icon: BookOpen},
  {id: 'settings', label: 'Settings', shortLabel: 'Setelan', icon: Settings},
];

const MOBILE_TABS: NavTab[] = [
  'dashboard',
  'schedule',
  'tasks',
  'notes',
  'calendar',
  'settings',
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onNavigate,
  children,
}) => {
  const {
    settings,
    classes,
    activeClass,
    selectClass,
    setTheme,
    syncState,
    pendingSyncCount,
    syncNow,
    conflicts,
  } = useClassMate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);

  // Desktop Ctrl+K / Cmd+K shortcut for Global Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab);

  const syncLabel =
    syncState === 'offline'
      ? 'Offline'
      : syncState === 'syncing'
      ? 'Menyinkronkan...'
      : syncState === 'sync_failed'
      ? 'Sinkronisasi Gagal'
      : pendingSyncCount > 0
      ? `${pendingSyncCount} menunggu sinkron`
      : 'Tersinkron';

  const classOptions = classes.map((c) => ({
    value: c.id,
    label: c.name,
    subtitle: c.academicYear,
  }));

  return (
    <div className="min-h-screen bg-[var(--cm-bg-main)] text-[var(--cm-text-primary)]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--cm-border)] bg-[var(--cm-bg-card)] lg:flex">
        <div className="flex items-center gap-3 border-b border-[var(--cm-border-subtle)] px-5 py-4">
          <BrandLogo size={38} />
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-tight text-[var(--cm-text-primary)]">
              ClassMate
            </div>
            <div className="truncate text-[11px] text-[var(--cm-text-secondary)]">
              Your school life, organized.
            </div>
          </div>
        </div>

        <div className="border-b border-[var(--cm-border-subtle)] px-4 py-3">
          {classes.length > 0 ? (
            <div className="space-y-1.5">
              <CustomSelect
                label="Kelas Aktif"
                value={activeClass?.id || ''}
                onChange={(val) => void selectClass(val)}
                options={classOptions}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('classes')}
              className="flex w-full items-center justify-between gap-2 rounded-[var(--cm-radius-md)] border border-dashed border-[var(--cm-border)] bg-[var(--cm-bg-input)]/45 px-3 py-2.5 text-left text-xs transition-colors hover:border-[var(--cm-accent)] hover:bg-[var(--cm-bg-hover)]"
            >
              <div className="min-w-0">
                <div className="font-semibold text-[var(--cm-text-primary)]">
                  Belum ada kelas
                </div>
                <div className="truncate text-[11px] text-[var(--cm-text-secondary)]">
                  Tambah manual atau impor jadwal
                </div>
              </div>
              <Plus className="h-4 w-4 shrink-0 text-[var(--cm-accent-text)]" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-[var(--cm-radius-md)] px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent-text)]'
                    : 'text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-[var(--cm-border-subtle)] p-4">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={syncState === 'offline' || syncState === 'syncing'}
            className="flex w-full items-center justify-between gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)]/70 px-3 py-2 text-xs transition-colors hover:bg-[var(--cm-bg-hover)] disabled:cursor-default disabled:opacity-80"
          >
            <span className="flex items-center gap-2 truncate text-[var(--cm-text-primary)]">
              {syncState === 'offline' ? (
                <CloudOff className="h-3.5 w-3.5 shrink-0 text-[var(--cm-warning)]" />
              ) : syncState === 'syncing' ? (
                <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--cm-accent-text)]" />
              ) : syncState === 'sync_failed' ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--cm-danger)]" />
              ) : (
                <Wifi className="h-3.5 w-3.5 shrink-0 text-[var(--cm-success)]" />
              )}
              <span className="truncate">{syncLabel}</span>
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar (Strict height budget on mobile) */}
        <header className="sticky top-0 z-20 border-b border-[var(--cm-border)] bg-[var(--cm-bg-card)]/95 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="lg:hidden">
                <BrandLogo size={30} />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold text-[var(--cm-text-primary)] sm:text-lg">
                  {currentNav?.label || 'ClassMate'}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {conflicts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConflictOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--cm-radius-md)] border border-[var(--cm-warning)]/40 bg-[var(--cm-warning-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--cm-warning)]"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {conflicts.length} Konflik
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Pencarian global"
                className="flex min-h-[38px] items-center gap-2 rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] px-3 py-1.5 text-xs text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-bg-hover)] hover:text-[var(--cm-text-primary)] sm:min-w-[200px] sm:justify-between"
              >
                <span className="flex items-center gap-2">
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cari data...</span>
                </span>
                <kbd className="hidden rounded border border-[var(--cm-border)] bg-[var(--cm-bg-card)] px-1.5 py-0.5 font-mono-tabular text-[10px] sm:inline-block">
                  Ctrl+K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() =>
                  void setTheme(settings.theme === 'dark' ? 'light' : 'dark')
                }
                aria-label={
                  settings.theme === 'dark'
                    ? 'Beralih ke Light Mode'
                    : 'Beralih ke Dark Mode'
                }
                className="flex h-[38px] w-[38px] items-center justify-center rounded-[var(--cm-radius-md)] border border-[var(--cm-border)] bg-[var(--cm-bg-input)] text-[var(--cm-text-primary)] transition-colors hover:bg-[var(--cm-bg-hover)]"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-[var(--cm-accent-text)]" />
                ) : (
                  <Moon className="h-4 w-4 text-[var(--cm-text-primary)]" />
                )}
              </button>
            </div>
          </div>

          {syncState === 'offline' && (
            <div className="border-t border-[var(--cm-border-subtle)] bg-[var(--cm-warning-soft)] px-4 py-1 text-center text-xs font-medium text-[var(--cm-warning)]">
              Mode Offline — Data tersimpan lokal dan akan otomatis tersinkron saat terhubung internet.
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--cm-border)] bg-[var(--cm-bg-card)]/95 backdrop-blur-md lg:hidden"
        aria-label="Navigasi seluler"
      >
        <div className="grid h-15 grid-cols-6 items-center">
          {MOBILE_TABS.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onNavigate(tabId)}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  isActive
                    ? 'text-[var(--cm-accent-text)]'
                    : 'text-[var(--cm-text-secondary)]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={onNavigate}
      />

      <ConflictModal
        open={conflictOpen}
        onClose={() => setConflictOpen(false)}
      />
    </div>
  );
};
