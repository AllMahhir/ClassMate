import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  getFirebaseProjectInfo,
  signInWithGoogleFallback,
  subscribeFirebaseAuth,
  testConnection,
  type AuthBootstrapStatus,
} from '../services/firebase';
import {
  clearStore,
  deleteAttachmentBlob,
  getAllAttachmentBlobs,
  getAllFromStore,
  getAttachmentBlob,
  getMetaValue,
  getOrCreateLocalDeviceUid,
  getSyncQueue,
  pruneExpiredHistoryAndDeleted,
  putInStore,
  saveAttachmentBlob,
} from '../services/indexedDb';
import {checkAndTriggerReminders} from '../services/notificationService';
import {
  createId,
  ensureUserProfileDoc,
  flushSyncQueue,
  pullFromFirestore,
  queueUpsert,
} from '../services/syncService';
import type {
  AcademicEvent,
  AttachmentMeta,
  ClassMateBackupPayload,
  ExtractedScheduleDraft,
  HistoryActionType,
  HistoryEntityType,
  HistoryEntry,
  NoteItem,
  ScheduleItem,
  SchoolClass,
  SubjectItem,
  SyncConflict,
  SyncState,
  TaskItem,
  TaskStatus,
  ThemeMode,
  UserSettings,
} from '../types/classmate';
import {applyTheme, getSavedTheme} from '../utils/themeUtils';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'warning' | 'danger';
  undoAction?: () => Promise<void> | void;
  undoLabel?: string;
}

export interface ClassImpactCounts {
  schedules: number;
  tasks: number;
  events: number;
  subjects: number;
  notes: number;
  total: number;
}

interface ClassDeleteSnapshot {
  schoolClass: SchoolClass;
  cascadeDeletedAt?: number;
  scheduleIds?: string[];
  taskIds?: string[];
  eventIds?: string[];
  subjectIds?: string[];
  noteIds?: string[];
}

const LEGACY_UNUSED_DEFAULTS = new Set([
  'X.1',
  'X.2',
  'X.3',
  'XI.1',
  'XI.2',
  'XI.3',
  'XII.1',
  'XII.2',
]);

export function normalizeClassNameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isItemInClass(
  item: {classId?: string; className?: string},
  classId: string,
  className?: string
): boolean {
  if (!classId) return false;
  if (item.classId) return item.classId === classId;
  if (item.className && className) {
    return (
      normalizeClassNameKey(item.className) === normalizeClassNameKey(className)
    );
  }
  return false;
}

interface ClassMateContextValue {
  uid: string;
  authStatus: AuthBootstrapStatus;
  isLoading: boolean;
  isOnline: boolean;
  syncState: SyncState;
  pendingSyncCount: number;
  lastSyncedAt: number | null;
  conflicts: SyncConflict[];
  settings: UserSettings;
  allClasses: SchoolClass[];
  classes: SchoolClass[];
  activeClass: SchoolClass | null;
  subjects: SubjectItem[];
  schedules: ScheduleItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  events: AcademicEvent[];
  // Active-class scoped collections
  activeSubjects: SubjectItem[];
  activeSchedules: ScheduleItem[];
  activeTasks: TaskItem[];
  activeNotes: NoteItem[];
  activeEvents: AcademicEvent[];
  history: HistoryEntry[];
  attachments: AttachmentMeta[];
  toasts: ToastMessage[];
  now: Date;
  // Actions
  setTheme: (theme: ThemeMode) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  selectClass: (classId: string) => Promise<void>;
  createClass: (
    name: string,
    options?: {
      description?: string;
      academicYear?: string;
      activate?: boolean;
    }
  ) => Promise<SchoolClass>;
  renameClass: (
    classId: string,
    newName: string,
    options?: {
      description?: string;
      academicYear?: string;
      isActive?: boolean;
    }
  ) => Promise<SchoolClass>;
  toggleClassActive: (classId: string, isActive: boolean) => Promise<void>;
  getClassImpactCounts: (classId: string) => ClassImpactCounts;
  deleteClass: (
    classId: string,
    options: {
      mode: 'soft_with_data' | 'move_data_to_class';
      targetClassId?: string;
    }
  ) => Promise<void>;
  importClassSchedulesBatch: (
    entries: Array<{className: string; items: ExtractedScheduleDraft[]}>
  ) => Promise<{
    addedClasses: string[];
    updatedClasses: string[];
    totalSessions: number;
  }>;
  addClassOption: (name: string) => Promise<SchoolClass | null>;
  syncNow: () => Promise<void>;
  resolveConflict: (conflictId: string, choice: 'local' | 'remote') => Promise<void>;
  connectGoogleFallback: () => Promise<void>;
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  // Subjects
  saveSubject: (
    data: Partial<SubjectItem> & {name: string},
    existingId?: string
  ) => Promise<SubjectItem>;
  deleteSubject: (id: string) => Promise<void>;
  // Schedules
  saveScheduleItem: (
    data: Partial<ScheduleItem> & {
      classId?: string;
      className: string;
      day: ScheduleItem['day'];
      startTime: string;
      endTime: string;
      subjectName: string;
    },
    existingId?: string
  ) => Promise<ScheduleItem>;
  deleteScheduleItem: (id: string) => Promise<void>;
  replaceClassSchedule: (
    className: string,
    drafts: ExtractedScheduleDraft[]
  ) => Promise<void>;
  // Tasks
  saveTask: (
    data: Partial<TaskItem> & {title: string},
    existingId?: string
  ) => Promise<TaskItem>;
  updateTaskStatus: (id: string, status: TaskStatus) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  importConfirmedTasks: (
    tasksToAdd: Array<{
      title: string;
      subjectName: string;
      description: string;
      dueDate: string;
      dueTime: string;
    }>
  ) => Promise<number>;
  // Notes
  saveNote: (
    data: Partial<NoteItem> & {title: string; content: string},
    existingId?: string
  ) => Promise<NoteItem>;
  deleteNote: (id: string) => Promise<void>;
  // Events
  saveEvent: (
    data: Partial<AcademicEvent> & {
      title: string;
      date: string;
      type: AcademicEvent['type'];
    },
    existingId?: string
  ) => Promise<AcademicEvent>;
  deleteEvent: (id: string) => Promise<void>;
  // Attachments
  addAttachment: (
    file: File,
    parentId: string,
    parentType: 'task' | 'note'
  ) => Promise<AttachmentMeta>;
  openAttachment: (att: AttachmentMeta) => Promise<void>;
  removeAttachment: (attId: string) => Promise<void>;
  // History & Restore
  restoreHistoryEntry: (entry: HistoryEntry) => Promise<void>;
  // Backup & Transfer
  buildBackupPayload: (includeAttachments: boolean) => Promise<ClassMateBackupPayload>;
  applyBackupPayload: (payload: ClassMateBackupPayload) => Promise<void>;
  firebaseProjectInfo: ReturnType<typeof getFirebaseProjectInfo>;
}

const ClassMateContext = createContext<ClassMateContextValue | null>(null);

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const ClassMateProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [uid, setUid] = useState<string>('');
  const [authStatus, setAuthStatus] =
    useState<AuthBootstrapStatus>('initializing');
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncState, setSyncState] = useState<SyncState>(
    typeof navigator !== 'undefined' && navigator.onLine ? 'online' : 'offline'
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);

  const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [attachments, setAttachments] = useState<AttachmentMeta[]>([]);
  const [settings, setSettings] = useState<UserSettings>({
    id: 'preferences',
    ownerUid: '',
    theme: getSavedTheme(),
    activeClassId: '',
    activeClassName: '',
    classes: [],
    remindersEnabled: false,
    reminderLeadMinutes: 15,
    updatedAt: Date.now(),
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [now, setNow] = useState(() => new Date());
  const syncingRef = useRef(false);

  const classes = useMemo(
    () =>
      [...allClasses]
        .filter((c) => c.isActive !== false)
        .sort((a, b) => a.createdAt - b.createdAt),
    [allClasses]
  );

  const activeClass = useMemo(() => {
    if (classes.length === 0) return null;
    return classes.find((c) => c.id === settings.activeClassId) || classes[0];
  }, [classes, settings.activeClassId]);

  const activeSubjects = useMemo(
    () =>
      activeClass
        ? subjects.filter((s) => isItemInClass(s, activeClass.id, activeClass.name))
        : [],
    [subjects, activeClass]
  );

  const activeSchedules = useMemo(
    () =>
      activeClass
        ? schedules.filter((s) => isItemInClass(s, activeClass.id, activeClass.name))
        : [],
    [schedules, activeClass]
  );

  const activeTasks = useMemo(
    () =>
      activeClass
        ? tasks.filter((t) => isItemInClass(t, activeClass.id, activeClass.name))
        : [],
    [tasks, activeClass]
  );

  const activeNotes = useMemo(
    () =>
      activeClass
        ? notes.filter((n) => isItemInClass(n, activeClass.id, activeClass.name))
        : [],
    [notes, activeClass]
  );

  const activeEvents = useMemo(
    () =>
      activeClass
        ? events.filter((e) => isItemInClass(e, activeClass.id, activeClass.name))
        : [],
    [events, activeClass]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), {...toast, id}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const refreshPendingCount = useCallback(async () => {
    const q = await getSyncQueue();
    setPendingSyncCount(q.length);
  }, []);

  const loadLocalData = useCallback(async (effectiveUid: string) => {
    await pruneExpiredHistoryAndDeleted();
    const [
      classListRaw,
      subListRaw,
      schedListRaw,
      taskListRaw,
      noteListRaw,
      eventListRaw,
      histList,
      attList,
      settingsList,
      lastSyncMeta,
      queue,
    ] = await Promise.all([
      getAllFromStore('classes'),
      getAllFromStore('subjects'),
      getAllFromStore('schedules'),
      getAllFromStore('tasks'),
      getAllFromStore('notes'),
      getAllFromStore('events'),
      getAllFromStore('history'),
      getAllFromStore('attachments'),
      getAllFromStore('settings'),
      getMetaValue('lastSyncedAt'),
      getSyncQueue(),
    ]);

    let classList = [...classListRaw];
    let subList = [...subListRaw];
    let schedList = [...schedListRaw];
    let taskList = [...taskListRaw];
    let noteList = [...noteListRaw];
    let eventList = [...eventListRaw];
    let existingSettings = settingsList.find((s) => s.id === 'preferences');

    // One-time v1.7 migration from legacy className/default arrays ONLY when real user data exists
    const activeScheds = schedList.filter((s) => !s.deletedAt);
    const activeSubs = subList.filter((s) => !s.deletedAt);
    const activeTks = taskList.filter((t) => !t.deletedAt);
    const activeNts = noteList.filter((n) => !n.deletedAt);
    const activeEvs = eventList.filter((e) => !e.deletedAt);
    const hasAnyAcademicData =
      activeScheds.length > 0 ||
      activeSubs.length > 0 ||
      activeTks.length > 0 ||
      activeNts.length > 0 ||
      activeEvs.length > 0;

    if (classList.length === 0) {
      const candidateNames = new Set<string>();
      for (const s of activeScheds) {
        if (s.className && s.className.trim()) {
          candidateNames.add(s.className.trim());
        }
      }
      if (existingSettings?.classes) {
        for (const c of existingSettings.classes) {
          const trimmed = c.trim();
          if (trimmed && !LEGACY_UNUSED_DEFAULTS.has(trimmed)) {
            candidateNames.add(trimmed);
          }
        }
      }
      if (candidateNames.size === 0 && hasAnyAcademicData) {
        const fallbackName =
          existingSettings?.activeClassName?.trim() || 'Kelas Utama';
        candidateNames.add(fallbackName);
      }

      if (candidateNames.size > 0) {
        const ts = Date.now();
        const createdClasses: SchoolClass[] = [];
        for (const cname of candidateNames) {
          const cls: SchoolClass = {
            id: createId('cls'),
            ownerUid: effectiveUid,
            name: cname,
            isActive: true,
            createdAt: ts,
            updatedAt: ts,
            deletedAt: null,
            version: 1,
            pendingSync: true,
          };
          createdClasses.push(cls);
          await putInStore('classes', cls);
          await queueUpsert(
            'classes',
            cls.id,
            cls as unknown as Record<string, unknown>
          );
        }
        classList = createdClasses;

        const nameToClass = new Map(
          createdClasses.map((c) => [normalizeClassNameKey(c.name), c])
        );
        const preferredActive =
          (existingSettings?.activeClassName &&
            nameToClass.get(
              normalizeClassNameKey(existingSettings.activeClassName)
            )) ||
          createdClasses[0];

        // Attach classId to legacy schedules
        for (let i = 0; i < schedList.length; i += 1) {
          const item = schedList[i];
          if (!item.classId) {
            const matched =
              nameToClass.get(normalizeClassNameKey(item.className || '')) ||
              preferredActive;
            const updated: ScheduleItem = {
              ...item,
              classId: matched.id,
              className: matched.name,
              pendingSync: true,
            };
            schedList[i] = updated;
            await putInStore('schedules', updated);
          }
        }

        // Attach classId to legacy subjects/tasks/notes/events without classId
        for (let i = 0; i < subList.length; i += 1) {
          if (!subList[i].classId) {
            subList[i] = {...subList[i], classId: preferredActive.id};
            await putInStore('subjects', subList[i]);
          }
        }
        for (let i = 0; i < taskList.length; i += 1) {
          if (!taskList[i].classId) {
            taskList[i] = {...taskList[i], classId: preferredActive.id};
            await putInStore('tasks', taskList[i]);
          }
        }
        for (let i = 0; i < noteList.length; i += 1) {
          if (!noteList[i].classId) {
            noteList[i] = {...noteList[i], classId: preferredActive.id};
            await putInStore('notes', noteList[i]);
          }
        }
        for (let i = 0; i < eventList.length; i += 1) {
          if (!eventList[i].classId) {
            eventList[i] = {...eventList[i], classId: preferredActive.id};
            await putInStore('events', eventList[i]);
          }
        }
      }
    }

    const nonDeletedClasses = classList.filter((c) => !c.deletedAt);
    const activeEnabledClasses = nonDeletedClasses
      .filter((c) => c.isActive !== false)
      .sort((a, b) => a.createdAt - b.createdAt);

    // Ensure schedules missing classId get linked if matching class exists
    if (nonDeletedClasses.length > 0) {
      const byName = new Map(
        nonDeletedClasses.map((c) => [normalizeClassNameKey(c.name), c])
      );
      for (let i = 0; i < schedList.length; i += 1) {
        const sc = schedList[i];
        if (!sc.classId && sc.className) {
          const hit = byName.get(normalizeClassNameKey(sc.className));
          if (hit) {
            schedList[i] = {...sc, classId: hit.id, className: hit.name};
            await putInStore('schedules', schedList[i]);
          }
        }
      }
    }

    setAllClasses(nonDeletedClasses);
    setSubjects(subList.filter((s) => !s.deletedAt));
    setSchedules(schedList.filter((s) => !s.deletedAt));
    setTasks(taskList.filter((t) => !t.deletedAt));
    setNotes(noteList.filter((n) => !n.deletedAt));
    setEvents(eventList.filter((e) => !e.deletedAt));
    setHistory(histList.sort((a, b) => b.timestamp - a.timestamp));
    setAttachments(attList);
    setPendingSyncCount(queue.length);
    if (typeof lastSyncMeta === 'number') {
      setLastSyncedAt(lastSyncMeta);
    }

    // Resolve active class dynamically (NEVER fall back to fake defaults!)
    let resolvedActiveClass: SchoolClass | undefined;
    if (activeEnabledClasses.length > 0) {
      resolvedActiveClass =
        (existingSettings?.activeClassId &&
          activeEnabledClasses.find(
            (c) => c.id === existingSettings?.activeClassId
          )) ||
        (existingSettings?.activeClassName &&
          activeEnabledClasses.find(
            (c) =>
              normalizeClassNameKey(c.name) ===
              normalizeClassNameKey(existingSettings?.activeClassName || '')
          )) ||
        activeEnabledClasses[0];
    }

    const nextSettings: UserSettings = existingSettings
      ? {
          ...existingSettings,
          ownerUid: effectiveUid,
          activeClassId: resolvedActiveClass ? resolvedActiveClass.id : '',
          activeClassName: resolvedActiveClass ? resolvedActiveClass.name : '',
          classes: [],
        }
      : {
          id: 'preferences',
          ownerUid: effectiveUid,
          theme: getSavedTheme(),
          activeClassId: resolvedActiveClass ? resolvedActiveClass.id : '',
          activeClassName: resolvedActiveClass ? resolvedActiveClass.name : '',
          classes: [],
          remindersEnabled: false,
          reminderLeadMinutes: 15,
          updatedAt: Date.now(),
        };

    if (
      !existingSettings ||
      existingSettings.activeClassId !== nextSettings.activeClassId ||
      existingSettings.activeClassName !== nextSettings.activeClassName ||
      (existingSettings.classes && existingSettings.classes.length > 0)
    ) {
      await putInStore('settings', nextSettings);
    }

    setSettings(nextSettings);
    applyTheme(nextSettings.theme, false);
  }, []);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) {
      setSyncState('offline');
      return;
    }
    if (syncingRef.current || authStatus !== 'authenticated' || !uid) {
      return;
    }

    syncingRef.current = true;
    setSyncState('syncing');
    try {
      await ensureUserProfileDoc(
        uid,
        settings.activeClassName || '',
        settings.activeClassId || ''
      );
      const pushRes = await flushSyncQueue(uid);
      const pullRes = await pullFromFirestore(uid);
      if (pullRes.conflicts.length > 0) {
        setConflicts(pullRes.conflicts);
      }
      await loadLocalData(uid);
      if (pushRes.failedCount > 0) {
        setSyncState('sync_failed');
      } else {
        setSyncState('online');
        setLastSyncedAt(Date.now());
      }
    } catch {
      setSyncState('sync_failed');
    } finally {
      syncingRef.current = false;
      await refreshPendingCount();
    }
  }, [
    authStatus,
    uid,
    settings.activeClassName,
    settings.activeClassId,
    loadLocalData,
    refreshPendingCount,
  ]);

  // Boot: test connection, initialize local UID, subscribe Firebase Auth
  useEffect(() => {
    let active = true;
    void testConnection();

    (async () => {
      const localUid = await getOrCreateLocalDeviceUid();
      if (!active) return;
      setUid(localUid);
      await loadLocalData(localUid);
      setIsLoading(false);
    })();

    const unsubAuth = subscribeFirebaseAuth(async ({user, status}) => {
      if (!active) return;
      setAuthStatus(status);
      if (user) {
        setUid(user.uid);
        await loadLocalData(user.uid);
      }
    });

    return () => {
      active = false;
      unsubAuth();
    };
  }, [loadLocalData]);

  // Trigger sync when authenticated and online
  useEffect(() => {
    if (authStatus === 'authenticated' && uid && isOnline && !isLoading) {
      void syncNow();
    } else if (!isOnline) {
      setSyncState('offline');
    }
  }, [authStatus, uid, isOnline, isLoading, syncNow]);

  // Online / Offline listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncState('online');
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncState('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow]);

  // Local clock & reminder ticker (every 30s)
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNow(d);
      checkAndTriggerReminders({
        enabled: settings.remindersEnabled,
        leadMinutes: settings.reminderLeadMinutes,
        activeClassId: activeClass?.id || '',
        activeClassName: activeClass?.name || '',
        schedules,
        tasks,
        events,
      });
    };
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, [
    settings.remindersEnabled,
    settings.reminderLeadMinutes,
    activeClass?.id,
    activeClass?.name,
    schedules,
    tasks,
    events,
  ]);

  const recordHistory = useCallback(
    async (
      entityType: HistoryEntityType,
      entityId: string,
      entityTitle: string,
      action: HistoryActionType,
      beforeObj?: unknown,
      afterObj?: unknown,
      classId?: string
    ) => {
      const timestamp = Date.now();
      const entry: HistoryEntry = {
        id: createId('hist'),
        ownerUid: uid,
        classId: classId || settings.activeClassId || undefined,
        entityType,
        entityId,
        entityTitle: entityTitle || 'Tanpa judul',
        action,
        timestamp,
        expiresAt: timestamp + THIRTY_DAYS_MS,
        beforeSnapshot: beforeObj
          ? JSON.stringify(beforeObj).slice(0, 55000)
          : undefined,
        afterSnapshot: afterObj
          ? JSON.stringify(afterObj).slice(0, 55000)
          : undefined,
      };
      await putInStore('history', entry);
      setHistory((prev) => [entry, ...prev].slice(0, 400));
      await queueUpsert(
        'history',
        entry.id,
        entry as unknown as Record<string, unknown>
      );
    },
    [uid, settings.activeClassId]
  );

  const scheduleBackgroundSync = useCallback(() => {
    void refreshPendingCount();
    if (navigator.onLine && authStatus === 'authenticated') {
      window.setTimeout(() => {
        void syncNow();
      }, 350);
    }
  }, [authStatus, refreshPendingCount, syncNow]);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const next: UserSettings = {
        ...settings,
        ...patch,
        id: 'preferences',
        ownerUid: uid,
        classes: [],
        updatedAt: Date.now(),
      };
      if (patch.theme) {
        applyTheme(patch.theme, true);
      }
      setSettings(next);
      await putInStore('settings', next);
      await queueUpsert(
        'settings',
        next.id,
        next as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
    },
    [settings, uid, scheduleBackgroundSync]
  );

  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      await updateSettings({theme});
    },
    [updateSettings]
  );

  // CLASS MANAGEMENT (Dynamic ClassMate v1.7)
  const selectClass = useCallback(
    async (classId: string) => {
      const target = allClasses.find(
        (c) => c.id === classId && c.isActive !== false
      );
      if (!target) return;
      await updateSettings({
        activeClassId: target.id,
        activeClassName: target.name,
      });
    },
    [allClasses, updateSettings]
  );

  const createClass = useCallback(
    async (
      name: string,
      options?: {
        description?: string;
        academicYear?: string;
        activate?: boolean;
      }
    ): Promise<SchoolClass> => {
      const trimmed = name.trim().replace(/\s+/g, ' ');
      if (!trimmed) {
        throw new Error('Nama kelas tidak boleh kosong.');
      }
      if (trimmed.length > 64) {
        throw new Error('Nama kelas maksimal 64 karakter.');
      }

      const existingAll = await getAllFromStore('classes');
      const duplicate = existingAll.find(
        (c) =>
          !c.deletedAt &&
          normalizeClassNameKey(c.name) === normalizeClassNameKey(trimmed)
      );
      if (duplicate) {
        throw new Error(`Kelas "${duplicate.name}" sudah terdaftar.`);
      }

      const ts = Date.now();
      const newClass: SchoolClass = {
        id: createId('cls'),
        ownerUid: uid,
        name: trimmed,
        description: options?.description?.trim() || '',
        academicYear: options?.academicYear?.trim() || '',
        isActive: true,
        createdAt: ts,
        updatedAt: ts,
        deletedAt: null,
        version: 1,
        pendingSync: true,
      };

      await putInStore('classes', newClass);
      setAllClasses((prev) => [...prev, newClass]);
      await queueUpsert(
        'classes',
        newClass.id,
        newClass as unknown as Record<string, unknown>
      );
      await recordHistory(
        'class',
        newClass.id,
        `Kelas ${newClass.name}`,
        'created',
        undefined,
        newClass,
        newClass.id
      );

      if (options?.activate !== false || !settings.activeClassId) {
        await updateSettings({
          activeClassId: newClass.id,
          activeClassName: newClass.name,
        });
      } else {
        scheduleBackgroundSync();
      }

      return newClass;
    },
    [uid, settings.activeClassId, recordHistory, updateSettings, scheduleBackgroundSync]
  );

  const renameClass = useCallback(
    async (
      classId: string,
      newName: string,
      options?: {
        description?: string;
        academicYear?: string;
        isActive?: boolean;
      }
    ): Promise<SchoolClass> => {
      const trimmed = newName.trim().replace(/\s+/g, ' ');
      if (!trimmed) {
        throw new Error('Nama kelas tidak boleh kosong.');
      }
      if (trimmed.length > 64) {
        throw new Error('Nama kelas maksimal 64 karakter.');
      }

      const all = await getAllFromStore('classes');
      const existing = all.find((c) => c.id === classId && !c.deletedAt);
      if (!existing) {
        throw new Error('Kelas tidak ditemukan.');
      }

      const duplicate = all.find(
        (c) =>
          !c.deletedAt &&
          c.id !== classId &&
          normalizeClassNameKey(c.name) === normalizeClassNameKey(trimmed)
      );
      if (duplicate) {
        throw new Error(`Nama kelas "${duplicate.name}" sudah digunakan.`);
      }

      const ts = Date.now();
      const updated: SchoolClass = {
        ...existing,
        name: trimmed,
        description:
          options?.description !== undefined
            ? options.description.trim()
            : existing.description || '',
        academicYear:
          options?.academicYear !== undefined
            ? options.academicYear.trim()
            : existing.academicYear || '',
        isActive:
          options?.isActive !== undefined ? options.isActive : existing.isActive,
        updatedAt: ts,
        version: existing.version + 1,
        pendingSync: true,
      };

      await putInStore('classes', updated);
      await queueUpsert(
        'classes',
        updated.id,
        updated as unknown as Record<string, unknown>
      );

      // Update denormalized className on schedules while keeping classId intact
      const schedAll = await getAllFromStore('schedules');
      const updatedSchedules: ScheduleItem[] = [];
      for (const sc of schedAll) {
        if (!sc.deletedAt && sc.classId === classId && sc.className !== trimmed) {
          const nextSc: ScheduleItem = {
            ...sc,
            className: trimmed,
            updatedAt: ts,
            version: sc.version + 1,
            pendingSync: true,
          };
          await putInStore('schedules', nextSc);
          await queueUpsert(
            'schedules',
            nextSc.id,
            nextSc as unknown as Record<string, unknown>
          );
          updatedSchedules.push(nextSc);
        }
      }

      setAllClasses((prev) => prev.map((c) => (c.id === classId ? updated : c)));
      if (updatedSchedules.length > 0) {
        const updMap = new Map(updatedSchedules.map((s) => [s.id, s]));
        setSchedules((prev) => prev.map((s) => updMap.get(s.id) || s));
      }

      await recordHistory(
        'class',
        updated.id,
        `Kelas ${existing.name} → ${updated.name}`,
        'updated',
        existing,
        updated,
        updated.id
      );

      if (settings.activeClassId === classId) {
        await updateSettings({
          activeClassId: updated.id,
          activeClassName: updated.name,
        });
      } else {
        scheduleBackgroundSync();
      }

      return updated;
    },
    [settings.activeClassId, recordHistory, updateSettings, scheduleBackgroundSync]
  );

  const toggleClassActive = useCallback(
    async (classId: string, isActive: boolean) => {
      const target = allClasses.find((c) => c.id === classId);
      if (!target) return;
      await renameClass(classId, target.name, {isActive});

      if (!isActive && settings.activeClassId === classId) {
        const fallback = allClasses.find(
          (c) => c.id !== classId && c.isActive !== false
        );
        await updateSettings({
          activeClassId: fallback ? fallback.id : '',
          activeClassName: fallback ? fallback.name : '',
        });
      } else if (isActive && !settings.activeClassId) {
        await updateSettings({
          activeClassId: target.id,
          activeClassName: target.name,
        });
      }
    },
    [allClasses, renameClass, settings.activeClassId, updateSettings]
  );

  const getClassImpactCounts = useCallback(
    (classId: string): ClassImpactCounts => {
      const target = allClasses.find((c) => c.id === classId);
      const cname = target?.name;
      const schedCount = schedules.filter((s) =>
        isItemInClass(s, classId, cname)
      ).length;
      const taskCount = tasks.filter((t) =>
        isItemInClass(t, classId, cname)
      ).length;
      const eventCount = events.filter((e) =>
        isItemInClass(e, classId, cname)
      ).length;
      const subjectCount = subjects.filter((s) =>
        isItemInClass(s, classId, cname)
      ).length;
      const noteCount = notes.filter((n) =>
        isItemInClass(n, classId, cname)
      ).length;
      return {
        schedules: schedCount,
        tasks: taskCount,
        events: eventCount,
        subjects: subjectCount,
        notes: noteCount,
        total: schedCount + taskCount + eventCount + subjectCount + noteCount,
      };
    },
    [allClasses, schedules, tasks, events, subjects, notes]
  );

  const deleteClass = useCallback(
    async (
      classId: string,
      options: {
        mode: 'soft_with_data' | 'move_data_to_class';
        targetClassId?: string;
      }
    ) => {
      const allCls = await getAllFromStore('classes');
      const target = allCls.find((c) => c.id === classId && !c.deletedAt);
      if (!target) return;

      const ts = Date.now();
      const targetMoveClass =
        options.mode === 'move_data_to_class' && options.targetClassId
          ? allCls.find((c) => c.id === options.targetClassId && !c.deletedAt)
          : undefined;

      const [schedAll, taskAll, eventAll, subAll, noteAll] = await Promise.all([
        getAllFromStore('schedules'),
        getAllFromStore('tasks'),
        getAllFromStore('events'),
        getAllFromStore('subjects'),
        getAllFromStore('notes'),
      ]);

      const affectedScheds = schedAll.filter(
        (s) => !s.deletedAt && isItemInClass(s, classId, target.name)
      );
      const affectedTasks = taskAll.filter(
        (t) => !t.deletedAt && isItemInClass(t, classId, target.name)
      );
      const affectedEvents = eventAll.filter(
        (e) => !e.deletedAt && isItemInClass(e, classId, target.name)
      );
      const affectedSubs = subAll.filter(
        (s) => !s.deletedAt && isItemInClass(s, classId, target.name)
      );
      const affectedNotes = noteAll.filter(
        (n) => !n.deletedAt && isItemInClass(n, classId, target.name)
      );

      if (targetMoveClass) {
        // Reassign all academic data to targetMoveClass before soft-deleting source class
        for (const s of affectedScheds) {
          const moved: ScheduleItem = {
            ...s,
            classId: targetMoveClass.id,
            className: targetMoveClass.name,
            updatedAt: ts,
            version: s.version + 1,
            pendingSync: true,
          };
          await putInStore('schedules', moved);
          await queueUpsert(
            'schedules',
            moved.id,
            moved as unknown as Record<string, unknown>
          );
        }
        for (const t of affectedTasks) {
          const moved: TaskItem = {
            ...t,
            classId: targetMoveClass.id,
            updatedAt: ts,
            version: t.version + 1,
            pendingSync: true,
          };
          await putInStore('tasks', moved);
          await queueUpsert(
            'tasks',
            moved.id,
            moved as unknown as Record<string, unknown>
          );
        }
        for (const ev of affectedEvents) {
          const moved: AcademicEvent = {
            ...ev,
            classId: targetMoveClass.id,
            updatedAt: ts,
            version: ev.version + 1,
            pendingSync: true,
          };
          await putInStore('events', moved);
          await queueUpsert(
            'events',
            moved.id,
            moved as unknown as Record<string, unknown>
          );
        }
        for (const sub of affectedSubs) {
          const moved: SubjectItem = {
            ...sub,
            classId: targetMoveClass.id,
            updatedAt: ts,
            version: sub.version + 1,
            pendingSync: true,
          };
          await putInStore('subjects', moved);
          await queueUpsert(
            'subjects',
            moved.id,
            moved as unknown as Record<string, unknown>
          );
        }
        for (const n of affectedNotes) {
          const moved: NoteItem = {
            ...n,
            classId: targetMoveClass.id,
            updatedAt: ts,
            version: n.version + 1,
            pendingSync: true,
          };
          await putInStore('notes', moved);
          await queueUpsert(
            'notes',
            moved.id,
            moved as unknown as Record<string, unknown>
          );
        }
      } else {
        // Soft-delete all linked academic items cleanly so they remain 30-day recoverable
        for (const s of affectedScheds) {
          const sd: ScheduleItem = {
            ...s,
            deletedAt: ts,
            updatedAt: ts,
            version: s.version + 1,
            pendingSync: true,
          };
          await putInStore('schedules', sd);
          await queueUpsert(
            'schedules',
            sd.id,
            sd as unknown as Record<string, unknown>
          );
        }
        for (const t of affectedTasks) {
          const sd: TaskItem = {
            ...t,
            deletedAt: ts,
            updatedAt: ts,
            version: t.version + 1,
            pendingSync: true,
          };
          await putInStore('tasks', sd);
          await queueUpsert(
            'tasks',
            sd.id,
            sd as unknown as Record<string, unknown>
          );
        }
        for (const ev of affectedEvents) {
          const sd: AcademicEvent = {
            ...ev,
            deletedAt: ts,
            updatedAt: ts,
            version: ev.version + 1,
            pendingSync: true,
          };
          await putInStore('events', sd);
          await queueUpsert(
            'events',
            sd.id,
            sd as unknown as Record<string, unknown>
          );
        }
        for (const sub of affectedSubs) {
          const sd: SubjectItem = {
            ...sub,
            deletedAt: ts,
            updatedAt: ts,
            version: sub.version + 1,
            pendingSync: true,
          };
          await putInStore('subjects', sd);
          await queueUpsert(
            'subjects',
            sd.id,
            sd as unknown as Record<string, unknown>
          );
        }
        for (const n of affectedNotes) {
          const sd: NoteItem = {
            ...n,
            deletedAt: ts,
            updatedAt: ts,
            version: n.version + 1,
            pendingSync: true,
          };
          await putInStore('notes', sd);
          await queueUpsert(
            'notes',
            sd.id,
            sd as unknown as Record<string, unknown>
          );
        }
      }

      const softDeletedClass: SchoolClass = {
        ...target,
        deletedAt: ts,
        updatedAt: ts,
        version: target.version + 1,
        pendingSync: true,
      };
      await putInStore('classes', softDeletedClass);
      await queueUpsert(
        'classes',
        softDeletedClass.id,
        softDeletedClass as unknown as Record<string, unknown>
      );

      const snapshot: ClassDeleteSnapshot = {
        schoolClass: target,
        cascadeDeletedAt: targetMoveClass ? undefined : ts,
        scheduleIds: targetMoveClass ? [] : affectedScheds.map((s) => s.id),
        taskIds: targetMoveClass ? [] : affectedTasks.map((t) => t.id),
        eventIds: targetMoveClass ? [] : affectedEvents.map((e) => e.id),
        subjectIds: targetMoveClass ? [] : affectedSubs.map((s) => s.id),
        noteIds: targetMoveClass ? [] : affectedNotes.map((n) => n.id),
      };

      await recordHistory(
        'class',
        target.id,
        `Kelas ${target.name}`,
        'deleted',
        snapshot,
        softDeletedClass,
        target.id
      );

      const remainingActive = allCls.filter(
        (c) => !c.deletedAt && c.id !== classId && c.isActive !== false
      );
      const nextActive =
        targetMoveClass || remainingActive[0] || null;

      await updateSettings({
        activeClassId:
          settings.activeClassId === classId
            ? nextActive?.id || ''
            : settings.activeClassId,
        activeClassName:
          settings.activeClassId === classId
            ? nextActive?.name || ''
            : settings.activeClassName,
      });

      await loadLocalData(uid);
      scheduleBackgroundSync();

      pushToast({
        title: `Kelas "${target.name}" dihapus`,
        description: targetMoveClass
          ? `Data akademik dipindahkan ke kelas ${targetMoveClass.name}.`
          : 'Dapat dipulihkan selama 30 hari di Riwayat & Pemulihan.',
        undoLabel: targetMoveClass ? undefined : 'Urungkan',
        undoAction: targetMoveClass
          ? undefined
          : async () => {
              const undoTs = Date.now();
              const restoredClass: SchoolClass = {
                ...target,
                deletedAt: null,
                updatedAt: undoTs,
                version: softDeletedClass.version + 1,
                pendingSync: true,
              };
              await putInStore('classes', restoredClass);
              await queueUpsert(
                'classes',
                restoredClass.id,
                restoredClass as unknown as Record<string, unknown>
              );

              for (const s of affectedScheds) {
                const r = {
                  ...s,
                  deletedAt: null,
                  updatedAt: undoTs,
                  version: s.version + 2,
                  pendingSync: true,
                };
                await putInStore('schedules', r);
                await queueUpsert(
                  'schedules',
                  r.id,
                  r as unknown as Record<string, unknown>
                );
              }
              for (const t of affectedTasks) {
                const r = {
                  ...t,
                  deletedAt: null,
                  updatedAt: undoTs,
                  version: t.version + 2,
                  pendingSync: true,
                };
                await putInStore('tasks', r);
                await queueUpsert(
                  'tasks',
                  r.id,
                  r as unknown as Record<string, unknown>
                );
              }
              for (const ev of affectedEvents) {
                const r = {
                  ...ev,
                  deletedAt: null,
                  updatedAt: undoTs,
                  version: ev.version + 2,
                  pendingSync: true,
                };
                await putInStore('events', r);
                await queueUpsert(
                  'events',
                  r.id,
                  r as unknown as Record<string, unknown>
                );
              }
              for (const sub of affectedSubs) {
                const r = {
                  ...sub,
                  deletedAt: null,
                  updatedAt: undoTs,
                  version: sub.version + 2,
                  pendingSync: true,
                };
                await putInStore('subjects', r);
                await queueUpsert(
                  'subjects',
                  r.id,
                  r as unknown as Record<string, unknown>
                );
              }
              for (const n of affectedNotes) {
                const r = {
                  ...n,
                  deletedAt: null,
                  updatedAt: undoTs,
                  version: n.version + 2,
                  pendingSync: true,
                };
                await putInStore('notes', r);
                await queueUpsert(
                  'notes',
                  r.id,
                  r as unknown as Record<string, unknown>
                );
              }

              await recordHistory(
                'class',
                target.id,
                `Kelas ${target.name}`,
                'restored',
                softDeletedClass,
                restoredClass,
                target.id
              );
              await updateSettings({
                activeClassId: restoredClass.id,
                activeClassName: restoredClass.name,
              });
              await loadLocalData(uid);
              scheduleBackgroundSync();
            },
      });
    },
    [
      uid,
      settings.activeClassId,
      settings.activeClassName,
      recordHistory,
      updateSettings,
      loadLocalData,
      scheduleBackgroundSync,
      pushToast,
    ]
  );

  // Batch AI Schedule Import for 1 or Multiple Selected Classes (confirmed only!)
  const importClassSchedulesBatch = useCallback(
    async (
      entries: Array<{className: string; items: ExtractedScheduleDraft[]}>
    ) => {
      const ts = Date.now();
      const existingClassesAll = await getAllFromStore('classes');
      const schedAll = await getAllFromStore('schedules');

      const addedClasses: string[] = [];
      const updatedClasses: string[] = [];
      let totalSessions = 0;
      let firstTargetClass: SchoolClass | null = null;

      for (const entry of entries) {
        const cleanName = entry.className.trim().replace(/\s+/g, ' ');
        if (!cleanName) continue;

        let targetClass = existingClassesAll.find(
          (c) =>
            !c.deletedAt &&
            normalizeClassNameKey(c.name) === normalizeClassNameKey(cleanName)
        );

        if (!targetClass) {
          targetClass = {
            id: createId('cls'),
            ownerUid: uid,
            name: cleanName,
            isActive: true,
            createdAt: ts,
            updatedAt: ts,
            deletedAt: null,
            version: 1,
            pendingSync: true,
          };
          existingClassesAll.push(targetClass);
          await putInStore('classes', targetClass);
          await queueUpsert(
            'classes',
            targetClass.id,
            targetClass as unknown as Record<string, unknown>
          );
          await recordHistory(
            'class',
            targetClass.id,
            `Kelas ${targetClass.name}`,
            'created',
            undefined,
            targetClass,
            targetClass.id
          );
          addedClasses.push(targetClass.name);
        } else {
          if (targetClass.isActive === false) {
            targetClass = {
              ...targetClass,
              isActive: true,
              updatedAt: ts,
              version: targetClass.version + 1,
              pendingSync: true,
            };
            await putInStore('classes', targetClass);
            await queueUpsert(
              'classes',
              targetClass.id,
              targetClass as unknown as Record<string, unknown>
            );
          }
          updatedClasses.push(targetClass.name);
        }

        if (!firstTargetClass) {
          firstTargetClass = targetClass;
        }

        // Soft-delete existing schedules ONLY for this targetClass.id
        const oldForClass = schedAll.filter(
          (s) =>
            !s.deletedAt &&
            isItemInClass(s, targetClass!.id, targetClass!.name)
        );
        for (const oldItem of oldForClass) {
          const deleted: ScheduleItem = {
            ...oldItem,
            deletedAt: ts,
            updatedAt: ts,
            version: oldItem.version + 1,
            pendingSync: true,
          };
          await putInStore('schedules', deleted);
          await queueUpsert(
            'schedules',
            deleted.id,
            deleted as unknown as Record<string, unknown>
          );
        }

        // Insert newly confirmed schedule drafts
        const createdItems: ScheduleItem[] = [];
        for (const draft of entry.items) {
          if (!draft.subjectName.trim()) continue;
          const item: ScheduleItem = {
            id: createId('sched'),
            ownerUid: uid,
            classId: targetClass.id,
            className: targetClass.name,
            day: draft.day,
            startTime: draft.startTime,
            endTime: draft.endTime,
            subjectName: draft.subjectName.trim(),
            teacher: draft.teacher.trim(),
            room: draft.room.trim(),
            notes: draft.notes.trim(),
            isBreak: draft.isBreak,
            isSpecialEvent: draft.isSpecialEvent,
            confidence: draft.confidence,
            needsReview: draft.needsReview,
            createdAt: ts,
            updatedAt: ts,
            deletedAt: null,
            version: 1,
            pendingSync: true,
          };
          await putInStore('schedules', item);
          await queueUpsert(
            'schedules',
            item.id,
            item as unknown as Record<string, unknown>
          );
          createdItems.push(item);
          totalSessions += 1;
        }

        await recordHistory(
          'schedule',
          targetClass.id,
          `Pembaruan jadwal kelas ${targetClass.name} (${createdItems.length} sesi)`,
          'updated',
          oldForClass,
          createdItems,
          targetClass.id
        );
      }

      if (firstTargetClass) {
        await updateSettings({
          activeClassId: firstTargetClass.id,
          activeClassName: firstTargetClass.name,
        });
      }

      await loadLocalData(uid);
      scheduleBackgroundSync();

      return {addedClasses, updatedClasses, totalSessions};
    },
    [uid, recordHistory, updateSettings, loadLocalData, scheduleBackgroundSync]
  );

  const addClassOption = useCallback(
    async (name: string): Promise<SchoolClass | null> => {
      const trimmed = name.trim().replace(/\s+/g, ' ');
      if (!trimmed) return null;
      const existing = allClasses.find(
        (c) => normalizeClassNameKey(c.name) === normalizeClassNameKey(trimmed)
      );
      if (existing) {
        await selectClass(existing.id);
        return existing;
      }
      return createClass(trimmed, {activate: true});
    },
    [allClasses, selectClass, createClass]
  );

  // SUBJECTS
  const saveSubject = useCallback(
    async (
      data: Partial<SubjectItem> & {name: string},
      existingId?: string
    ): Promise<SubjectItem> => {
      const all = await getAllFromStore('subjects');
      const existing = existingId
        ? all.find((s) => s.id === existingId)
        : undefined;
      const ts = Date.now();
      const targetClassId =
        data.classId ?? existing?.classId ?? activeClass?.id ?? '';
      const item: SubjectItem = {
        id: existing ? existing.id : createId('subj'),
        ownerUid: uid,
        classId: targetClassId || undefined,
        name: data.name.trim(),
        code: data.code?.trim() || '',
        teacher: data.teacher?.trim() || '',
        color: data.color || existing?.color || '#B78B5B',
        createdAt: existing ? existing.createdAt : ts,
        updatedAt: ts,
        deletedAt: null,
        version: existing ? existing.version + 1 : 1,
        pendingSync: true,
      };
      await putInStore('subjects', item);
      setSubjects((prev) =>
        existing
          ? prev.map((x) => (x.id === item.id ? item : x))
          : [...prev, item]
      );
      await recordHistory(
        'subject',
        item.id,
        item.name,
        existing ? 'updated' : 'created',
        existing,
        item,
        item.classId
      );
      await queueUpsert(
        'subjects',
        item.id,
        item as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
      return item;
    },
    [uid, activeClass?.id, recordHistory, scheduleBackgroundSync]
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      const all = await getAllFromStore('subjects');
      const existing = all.find((s) => s.id === id);
      if (!existing) return;
      const ts = Date.now();
      const softDeleted: SubjectItem = {
        ...existing,
        deletedAt: ts,
        updatedAt: ts,
        version: existing.version + 1,
        pendingSync: true,
      };
      await putInStore('subjects', softDeleted);
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      await recordHistory(
        'subject',
        id,
        existing.name,
        'deleted',
        existing,
        softDeleted,
        existing.classId
      );
      await queueUpsert(
        'subjects',
        id,
        softDeleted as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();

      pushToast({
        title: `Mata pelajaran "${existing.name}" dihapus`,
        undoLabel: 'Urungkan',
        undoAction: async () => {
          const restored: SubjectItem = {
            ...existing,
            deletedAt: null,
            updatedAt: Date.now(),
            version: softDeleted.version + 1,
            pendingSync: true,
          };
          await putInStore('subjects', restored);
          setSubjects((prev) => [...prev, restored]);
          await recordHistory(
            'subject',
            id,
            existing.name,
            'restored',
            softDeleted,
            restored,
            existing.classId
          );
          await queueUpsert(
            'subjects',
            id,
            restored as unknown as Record<string, unknown>
          );
          scheduleBackgroundSync();
        },
      });
    },
    [recordHistory, scheduleBackgroundSync, pushToast]
  );

  // SCHEDULES
  const saveScheduleItem = useCallback(
    async (
      data: Partial<ScheduleItem> & {
        classId?: string;
        className: string;
        day: ScheduleItem['day'];
        startTime: string;
        endTime: string;
        subjectName: string;
      },
      existingId?: string
    ): Promise<ScheduleItem> => {
      const all = await getAllFromStore('schedules');
      const existing = existingId
        ? all.find((s) => s.id === existingId)
        : undefined;
      const ts = Date.now();
      const targetClassId =
        data.classId ?? existing?.classId ?? activeClass?.id ?? '';
      const resolvedClass =
        allClasses.find((c) => c.id === targetClassId) || activeClass;
      const item: ScheduleItem = {
        id: existing ? existing.id : createId('sched'),
        ownerUid: uid,
        classId: resolvedClass?.id || targetClassId || undefined,
        className: resolvedClass?.name || data.className,
        day: data.day,
        startTime: data.startTime,
        endTime: data.endTime,
        subjectId: data.subjectId || existing?.subjectId,
        subjectName: data.subjectName.trim(),
        teacher: data.teacher?.trim() || '',
        room: data.room?.trim() || '',
        notes: data.notes?.trim() || '',
        isBreak: Boolean(data.isBreak),
        isSpecialEvent: Boolean(data.isSpecialEvent),
        confidence: data.confidence || existing?.confidence || 'high',
        needsReview: Boolean(data.needsReview),
        createdAt: existing ? existing.createdAt : ts,
        updatedAt: ts,
        deletedAt: null,
        version: existing ? existing.version + 1 : 1,
        pendingSync: true,
      };
      await putInStore('schedules', item);
      setSchedules((prev) =>
        existing
          ? prev.map((x) => (x.id === item.id ? item : x))
          : [...prev, item]
      );
      await recordHistory(
        'schedule',
        item.id,
        `${item.day} ${item.startTime} · ${item.subjectName}`,
        existing ? 'updated' : 'created',
        existing,
        item,
        item.classId
      );
      await queueUpsert(
        'schedules',
        item.id,
        item as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
      return item;
    },
    [uid, activeClass, allClasses, recordHistory, scheduleBackgroundSync]
  );

  const deleteScheduleItem = useCallback(
    async (id: string) => {
      const all = await getAllFromStore('schedules');
      const existing = all.find((s) => s.id === id);
      if (!existing) return;
      const ts = Date.now();
      const softDeleted: ScheduleItem = {
        ...existing,
        deletedAt: ts,
        updatedAt: ts,
        version: existing.version + 1,
        pendingSync: true,
      };
      await putInStore('schedules', softDeleted);
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      await recordHistory(
        'schedule',
        id,
        `${existing.day} ${existing.startTime} · ${existing.subjectName}`,
        'deleted',
        existing,
        softDeleted,
        existing.classId
      );
      await queueUpsert(
        'schedules',
        id,
        softDeleted as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();

      pushToast({
        title: `Jadwal "${existing.subjectName}" dihapus`,
        undoLabel: 'Urungkan',
        undoAction: async () => {
          const restored: ScheduleItem = {
            ...existing,
            deletedAt: null,
            updatedAt: Date.now(),
            version: softDeleted.version + 1,
            pendingSync: true,
          };
          await putInStore('schedules', restored);
          setSchedules((prev) => [...prev, restored]);
          await recordHistory(
            'schedule',
            id,
            `${existing.day} ${existing.startTime} · ${existing.subjectName}`,
            'restored',
            softDeleted,
            restored,
            existing.classId
          );
          await queueUpsert(
            'schedules',
            id,
            restored as unknown as Record<string, unknown>
          );
          scheduleBackgroundSync();
        },
      });
    },
    [recordHistory, scheduleBackgroundSync, pushToast]
  );

  // Single-class wrapper around importClassSchedulesBatch for compatibility
  const replaceClassSchedule = useCallback(
    async (className: string, drafts: ExtractedScheduleDraft[]) => {
      await importClassSchedulesBatch([{className, items: drafts}]);
    },
    [importClassSchedulesBatch]
  );

  // TASKS
  const saveTask = useCallback(
    async (
      data: Partial<TaskItem> & {title: string},
      existingId?: string
    ): Promise<TaskItem> => {
      const all = await getAllFromStore('tasks');
      const existing = existingId
        ? all.find((t) => t.id === existingId)
        : undefined;
      const ts = Date.now();
      const targetClassId =
        data.classId ?? existing?.classId ?? activeClass?.id ?? '';
      const item: TaskItem = {
        id: existing ? existing.id : createId('task'),
        ownerUid: uid,
        classId: targetClassId || undefined,
        title: data.title.trim(),
        subjectId: data.subjectId ?? existing?.subjectId,
        subjectName: data.subjectName ?? existing?.subjectName ?? '',
        description: data.description ?? existing?.description ?? '',
        dueDate: data.dueDate ?? existing?.dueDate ?? '',
        dueTime: data.dueTime ?? existing?.dueTime ?? '',
        status: data.status ?? existing?.status ?? 'todo',
        attachmentIds: data.attachmentIds ?? existing?.attachmentIds ?? [],
        createdAt: existing ? existing.createdAt : ts,
        updatedAt: ts,
        deletedAt: null,
        version: existing ? existing.version + 1 : 1,
        pendingSync: true,
      };
      await putInStore('tasks', item);
      setTasks((prev) =>
        existing
          ? prev.map((x) => (x.id === item.id ? item : x))
          : [item, ...prev]
      );
      await recordHistory(
        'task',
        item.id,
        item.title,
        existing ? 'updated' : 'created',
        existing,
        item,
        item.classId
      );
      await queueUpsert(
        'tasks',
        item.id,
        item as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
      return item;
    },
    [uid, activeClass?.id, recordHistory, scheduleBackgroundSync]
  );

  const updateTaskStatus = useCallback(
    async (id: string, status: TaskStatus) => {
      const all = await getAllFromStore('tasks');
      const existing = all.find((t) => t.id === id);
      if (!existing) return;
      const updated: TaskItem = {
        ...existing,
        status,
        updatedAt: Date.now(),
        version: existing.version + 1,
        pendingSync: true,
      };
      await putInStore('tasks', updated);
      setTasks((prev) => prev.map((x) => (x.id === id ? updated : x)));
      await recordHistory(
        'task',
        id,
        existing.title,
        'updated',
        existing,
        updated,
        existing.classId
      );
      await queueUpsert(
        'tasks',
        id,
        updated as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
    },
    [recordHistory, scheduleBackgroundSync]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const all = await getAllFromStore('tasks');
      const existing = all.find((t) => t.id === id);
      if (!existing) return;
      const ts = Date.now();
      const softDeleted: TaskItem = {
        ...existing,
        deletedAt: ts,
        updatedAt: ts,
        version: existing.version + 1,
        pendingSync: true,
      };
      await putInStore('tasks', softDeleted);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      await recordHistory(
        'task',
        id,
        existing.title,
        'deleted',
        existing,
        softDeleted,
        existing.classId
      );
      await queueUpsert(
        'tasks',
        id,
        softDeleted as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();

      pushToast({
        title: `Tugas "${existing.title}" dihapus`,
        undoLabel: 'Urungkan',
        undoAction: async () => {
          const restored: TaskItem = {
            ...existing,
            deletedAt: null,
            updatedAt: Date.now(),
            version: softDeleted.version + 1,
            pendingSync: true,
          };
          await putInStore('tasks', restored);
          setTasks((prev) => [restored, ...prev]);
          await recordHistory(
            'task',
            id,
            existing.title,
            'restored',
            softDeleted,
            restored,
            existing.classId
          );
          await queueUpsert(
            'tasks',
            id,
            restored as unknown as Record<string, unknown>
          );
          scheduleBackgroundSync();
        },
      });
    },
    [recordHistory, scheduleBackgroundSync, pushToast]
  );

  const importConfirmedTasks = useCallback(
    async (
      tasksToAdd: Array<{
        title: string;
        subjectName: string;
        description: string;
        dueDate: string;
        dueTime: string;
      }>
    ) => {
      const ts = Date.now();
      const added: TaskItem[] = [];
      const targetClassId = activeClass?.id || '';
      for (const draft of tasksToAdd) {
        const item: TaskItem = {
          id: createId('task'),
          ownerUid: uid,
          classId: targetClassId || undefined,
          title: draft.title.trim(),
          subjectName: draft.subjectName.trim(),
          description: draft.description.trim(),
          dueDate: draft.dueDate,
          dueTime: draft.dueTime,
          status: 'todo',
          attachmentIds: [],
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
          version: 1,
          pendingSync: true,
        };
        await putInStore('tasks', item);
        await queueUpsert(
          'tasks',
          item.id,
          item as unknown as Record<string, unknown>
        );
        await recordHistory(
          'task',
          item.id,
          item.title,
          'created',
          undefined,
          item,
          item.classId
        );
        added.push(item);
      }
      setTasks((prev) => [...added, ...prev]);
      scheduleBackgroundSync();
      return added.length;
    },
    [uid, activeClass?.id, recordHistory, scheduleBackgroundSync]
  );

  // NOTES
  const saveNote = useCallback(
    async (
      data: Partial<NoteItem> & {title: string; content: string},
      existingId?: string
    ): Promise<NoteItem> => {
      const all = await getAllFromStore('notes');
      const existing = existingId
        ? all.find((n) => n.id === existingId)
        : undefined;
      const ts = Date.now();
      const targetClassId =
        data.classId ?? existing?.classId ?? activeClass?.id ?? '';
      const item: NoteItem = {
        id: existing ? existing.id : createId('note'),
        ownerUid: uid,
        classId: targetClassId || undefined,
        title: data.title,
        content: data.content,
        imageIds: data.imageIds ?? existing?.imageIds ?? [],
        createdAt: existing ? existing.createdAt : ts,
        updatedAt: ts,
        deletedAt: null,
        version: existing ? existing.version + 1 : 1,
        pendingSync: true,
      };
      await putInStore('notes', item);
      setNotes((prev) =>
        existing
          ? prev.map((x) => (x.id === item.id ? item : x))
          : [item, ...prev]
      );
      if (!existing) {
        await recordHistory(
          'note',
          item.id,
          item.title || 'Catatan tanpa judul',
          'created',
          undefined,
          item,
          item.classId
        );
      } else if (
        existing.title !== item.title ||
        Math.abs(existing.content.length - item.content.length) > 25
      ) {
        await recordHistory(
          'note',
          item.id,
          item.title || 'Catatan tanpa judul',
          'updated',
          existing,
          item,
          item.classId
        );
      }
      await queueUpsert(
        'notes',
        item.id,
        item as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
      return item;
    },
    [uid, activeClass?.id, recordHistory, scheduleBackgroundSync]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const all = await getAllFromStore('notes');
      const existing = all.find((n) => n.id === id);
      if (!existing) return;
      const ts = Date.now();
      const softDeleted: NoteItem = {
        ...existing,
        deletedAt: ts,
        updatedAt: ts,
        version: existing.version + 1,
        pendingSync: true,
      };
      await putInStore('notes', softDeleted);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      await recordHistory(
        'note',
        id,
        existing.title || 'Catatan tanpa judul',
        'deleted',
        existing,
        softDeleted,
        existing.classId
      );
      await queueUpsert(
        'notes',
        id,
        softDeleted as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();

      pushToast({
        title: `Catatan "${existing.title || 'Tanpa judul'}" dihapus`,
        undoLabel: 'Urungkan',
        undoAction: async () => {
          const restored: NoteItem = {
            ...existing,
            deletedAt: null,
            updatedAt: Date.now(),
            version: softDeleted.version + 1,
            pendingSync: true,
          };
          await putInStore('notes', restored);
          setNotes((prev) => [restored, ...prev]);
          await recordHistory(
            'note',
            id,
            existing.title || 'Catatan tanpa judul',
            'restored',
            softDeleted,
            restored,
            existing.classId
          );
          await queueUpsert(
            'notes',
            id,
            restored as unknown as Record<string, unknown>
          );
          scheduleBackgroundSync();
        },
      });
    },
    [recordHistory, scheduleBackgroundSync, pushToast]
  );

  // ACADEMIC EVENTS
  const saveEvent = useCallback(
    async (
      data: Partial<AcademicEvent> & {
        title: string;
        date: string;
        type: AcademicEvent['type'];
      },
      existingId?: string
    ): Promise<AcademicEvent> => {
      const all = await getAllFromStore('events');
      const existing = existingId
        ? all.find((e) => e.id === existingId)
        : undefined;
      const ts = Date.now();
      const targetClassId =
        data.classId ?? existing?.classId ?? activeClass?.id ?? '';
      const item: AcademicEvent = {
        id: existing ? existing.id : createId('evt'),
        ownerUid: uid,
        classId: targetClassId || undefined,
        title: data.title.trim(),
        date: data.date,
        startTime: data.startTime || '',
        endTime: data.endTime || '',
        type: data.type,
        description: data.description?.trim() || '',
        subjectName: data.subjectName?.trim() || '',
        location: data.location?.trim() || '',
        createdAt: existing ? existing.createdAt : ts,
        updatedAt: ts,
        deletedAt: null,
        version: existing ? existing.version + 1 : 1,
        pendingSync: true,
      };
      await putInStore('events', item);
      setEvents((prev) =>
        existing
          ? prev.map((x) => (x.id === item.id ? item : x))
          : [...prev, item]
      );
      await recordHistory(
        'event',
        item.id,
        item.title,
        existing ? 'updated' : 'created',
        existing,
        item,
        item.classId
      );
      await queueUpsert(
        'events',
        item.id,
        item as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
      return item;
    },
    [uid, activeClass?.id, recordHistory, scheduleBackgroundSync]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      const all = await getAllFromStore('events');
      const existing = all.find((e) => e.id === id);
      if (!existing) return;
      const ts = Date.now();
      const softDeleted: AcademicEvent = {
        ...existing,
        deletedAt: ts,
        updatedAt: ts,
        version: existing.version + 1,
        pendingSync: true,
      };
      await putInStore('events', softDeleted);
      setEvents((prev) => prev.filter((e) => e.id !== id));
      await recordHistory(
        'event',
        id,
        existing.title,
        'deleted',
        existing,
        softDeleted,
        existing.classId
      );
      await queueUpsert(
        'events',
        id,
        softDeleted as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();

      pushToast({
        title: `Agenda "${existing.title}" dihapus`,
        undoLabel: 'Urungkan',
        undoAction: async () => {
          const restored: AcademicEvent = {
            ...existing,
            deletedAt: null,
            updatedAt: Date.now(),
            version: softDeleted.version + 1,
            pendingSync: true,
          };
          await putInStore('events', restored);
          setEvents((prev) => [...prev, restored]);
          await recordHistory(
            'event',
            id,
            existing.title,
            'restored',
            softDeleted,
            restored,
            existing.classId
          );
          await queueUpsert(
            'events',
            id,
            restored as unknown as Record<string, unknown>
          );
          scheduleBackgroundSync();
        },
      });
    },
    [recordHistory, scheduleBackgroundSync, pushToast]
  );

  // ATTACHMENTS
  const addAttachment = useCallback(
    async (
      file: File,
      parentId: string,
      parentType: 'task' | 'note'
    ): Promise<AttachmentMeta> => {
      const allowed = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/pdf',
      ];
      if (!allowed.includes(file.type)) {
        throw new Error('Lampiran hanya mendukung gambar (JPG, PNG, WEBP) atau PDF.');
      }
      if (file.size > 15 * 1024 * 1024) {
        throw new Error('Ukuran lampiran maksimal 15 MB.');
      }

      const id = createId('att');
      await saveAttachmentBlob(id, file.name, file.type, file);

      const meta: AttachmentMeta = {
        id,
        ownerUid: uid,
        parentId,
        parentType,
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        createdAt: Date.now(),
        cachedOffline: true,
      };
      await putInStore('attachments', meta);
      setAttachments((prev) => [...prev, meta]);
      await queueUpsert(
        'attachments',
        meta.id,
        meta as unknown as Record<string, unknown>
      );
      scheduleBackgroundSync();
      return meta;
    },
    [uid, scheduleBackgroundSync]
  );

  const openAttachment = useCallback(
    async (att: AttachmentMeta) => {
      const localBlob = await getAttachmentBlob(att.id);
      if (localBlob) {
        const url = URL.createObjectURL(localBlob.blob);
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        if (att.mimeType === 'application/pdf') {
          a.download = att.fileName;
        }
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        return;
      }

      if (att.downloadUrl && navigator.onLine) {
        try {
          const resp = await fetch(att.downloadUrl);
          const blob = await resp.blob();
          await saveAttachmentBlob(att.id, att.fileName, att.mimeType, blob);
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = att.fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
          return;
        } catch {
          // Fall through
        }
      }

      pushToast({
        title: 'Lampiran belum tersimpan offline',
        description:
          'Hubungkan perangkat ke internet untuk mengunduh lampiran ini terlebih dahulu.',
        variant: 'warning',
      });
    },
    [pushToast]
  );

  const removeAttachment = useCallback(async (attId: string) => {
    await deleteAttachmentBlob(attId);
    setAttachments((prev) => prev.filter((a) => a.id !== attId));
  }, []);

  // HISTORY RESTORE
  const restoreHistoryEntry = useCallback(
    async (entry: HistoryEntry) => {
      const rawJson =
        entry.action === 'deleted'
          ? entry.beforeSnapshot
          : entry.beforeSnapshot || entry.afterSnapshot;
      if (!rawJson) {
        pushToast({
          title: 'Versi cadangan tidak tersedia untuk entri ini',
          variant: 'warning',
        });
        return;
      }
      const parsed = JSON.parse(rawJson);

      if (entry.entityType === 'class' && parsed?.schoolClass) {
        const snap = parsed as ClassDeleteSnapshot;
        const ts = Date.now();
        const restoredClass: SchoolClass = {
          ...snap.schoolClass,
          ownerUid: uid,
          deletedAt: null,
          isActive: true,
          updatedAt: ts,
          version: (snap.schoolClass.version || 1) + 1,
          pendingSync: true,
        };
        await putInStore('classes', restoredClass);
        await queueUpsert(
          'classes',
          restoredClass.id,
          restoredClass as unknown as Record<string, unknown>
        );

        // Also restore linked cascade-deleted academic records
        const restoreStoreBatch = async (
          storeName: 'schedules' | 'tasks' | 'events' | 'subjects' | 'notes',
          ids?: string[]
        ) => {
          const all = await getAllFromStore(storeName);
          const idSet = new Set(ids || []);
          for (const item of all) {
            const matchById = idSet.has(item.id);
            const matchByTs =
              Boolean(snap.cascadeDeletedAt) &&
              item.classId === restoredClass.id &&
              item.deletedAt === snap.cascadeDeletedAt;
            if (matchById || matchByTs) {
              const r = {
                ...item,
                ownerUid: uid,
                deletedAt: null,
                updatedAt: ts,
                version: (item.version || 1) + 1,
                pendingSync: true,
              };
              await putInStore(storeName, r as never);
              await queueUpsert(
                storeName,
                r.id,
                r as unknown as Record<string, unknown>
              );
            }
          }
        };

        await Promise.all([
          restoreStoreBatch('schedules', snap.scheduleIds),
          restoreStoreBatch('tasks', snap.taskIds),
          restoreStoreBatch('events', snap.eventIds),
          restoreStoreBatch('subjects', snap.subjectIds),
          restoreStoreBatch('notes', snap.noteIds),
        ]);

        await recordHistory(
          'class',
          restoredClass.id,
          `Kelas ${restoredClass.name}`,
          'restored',
          undefined,
          restoredClass,
          restoredClass.id
        );
        await updateSettings({
          activeClassId: restoredClass.id,
          activeClassName: restoredClass.name,
        });
        await loadLocalData(uid);
        scheduleBackgroundSync();
        pushToast({
          title: `Kelas "${restoredClass.name}" beserta datanya dipulihkan`,
          variant: 'success',
        });
        return;
      }

      if (Array.isArray(parsed)) {
        for (const item of parsed as ScheduleItem[]) {
          const restored: ScheduleItem = {
            ...item,
            ownerUid: uid,
            deletedAt: null,
            updatedAt: Date.now(),
            version: (item.version || 1) + 1,
            pendingSync: true,
          };
          await putInStore('schedules', restored);
          await queueUpsert(
            'schedules',
            restored.id,
            restored as unknown as Record<string, unknown>
          );
        }
        await loadLocalData(uid);
        scheduleBackgroundSync();
        pushToast({
          title: 'Jadwal sebelumnya berhasil dipulihkan',
          variant: 'success',
        });
        return;
      }

      const storeMap = {
        class: 'classes',
        subject: 'subjects',
        schedule: 'schedules',
        task: 'tasks',
        note: 'notes',
        event: 'events',
      } as const;
      const storeName = storeMap[entry.entityType];
      const restored = {
        ...parsed,
        ownerUid: uid,
        deletedAt: null,
        updatedAt: Date.now(),
        version: Number(parsed.version || 1) + 1,
        pendingSync: true,
      };
      await putInStore(storeName, restored);
      await queueUpsert(storeName, restored.id, restored);
      await recordHistory(
        entry.entityType,
        entry.entityId,
        entry.entityTitle,
        'restored',
        undefined,
        restored,
        entry.classId
      );
      await loadLocalData(uid);
      scheduleBackgroundSync();
      pushToast({
        title: `"${entry.entityTitle}" berhasil dipulihkan`,
        variant: 'success',
      });
    },
    [uid, loadLocalData, recordHistory, scheduleBackgroundSync, updateSettings, pushToast]
  );

  // CONFLICT RESOLUTION
  const resolveConflict = useCallback(
    async (conflictId: string, choice: 'local' | 'remote') => {
      const target = conflicts.find((c) => c.id === conflictId);
      if (!target) return;
      const chosen =
        choice === 'local' ? target.localVersion : target.remoteVersion;
      const merged = {
        ...chosen,
        ownerUid: uid,
        updatedAt: Date.now(),
        version:
          Math.max(
            Number(target.localVersion.version || 1),
            Number(target.remoteVersion.version || 1)
          ) + 1,
        pendingSync: true,
      };
      await putInStore(target.collection, merged as never);
      await queueUpsert(target.collection, target.docId, merged);
      setConflicts((prev) => prev.filter((c) => c.id !== conflictId));
      await loadLocalData(uid);
      scheduleBackgroundSync();
    },
    [conflicts, uid, loadLocalData, scheduleBackgroundSync]
  );

  // BACKUP & RESTORE (supports v1 & v2)
  const buildBackupPayload = useCallback(
    async (includeAttachments: boolean): Promise<ClassMateBackupPayload> => {
      const [
        classList,
        subList,
        schedList,
        taskList,
        noteList,
        eventList,
        attList,
      ] = await Promise.all([
        getAllFromStore('classes'),
        getAllFromStore('subjects'),
        getAllFromStore('schedules'),
        getAllFromStore('tasks'),
        getAllFromStore('notes'),
        getAllFromStore('events'),
        getAllFromStore('attachments'),
      ]);

      let serializedAtts: ClassMateBackupPayload['attachments'] = attList;
      if (includeAttachments) {
        const blobs = await getAllAttachmentBlobs();
        const blobMap = new Map(blobs.map((b) => [b.id, b]));
        serializedAtts = await Promise.all(
          attList.map(async (meta) => {
            const rec = blobMap.get(meta.id);
            if (!rec || rec.blob.size > 3 * 1024 * 1024) return meta;
            const buf = await rec.blob.arrayBuffer();
            const bytes = new Uint8Array(buf);
            let binary = '';
            for (let i = 0; i < bytes.length; i += 1) {
              binary += String.fromCharCode(bytes[i]);
            }
            return {...meta, base64Data: btoa(binary)};
          })
        );
      }

      return {
        app: 'ClassMate',
        schemaVersion: 2,
        exportedAt: Date.now(),
        settings,
        classes: classList.filter((x) => !x.deletedAt),
        subjects: subList.filter((x) => !x.deletedAt),
        schedules: schedList.filter((x) => !x.deletedAt),
        tasks: taskList.filter((x) => !x.deletedAt),
        notes: noteList.filter((x) => !x.deletedAt),
        events: eventList.filter((x) => !x.deletedAt),
        attachments: serializedAtts,
      };
    },
    [settings]
  );

  const applyBackupPayload = useCallback(
    async (payload: ClassMateBackupPayload) => {
      if (
        payload.app !== 'ClassMate' ||
        (payload.schemaVersion !== 1 && payload.schemaVersion !== 2)
      ) {
        throw new Error('Format file backup ClassMate tidak valid.');
      }

      await Promise.all([
        clearStore('classes'),
        clearStore('subjects'),
        clearStore('schedules'),
        clearStore('tasks'),
        clearStore('notes'),
        clearStore('events'),
      ]);

      const ts = Date.now();
      for (const c of payload.classes || []) {
        const item: SchoolClass = {
          ...c,
          ownerUid: uid,
          updatedAt: ts,
          pendingSync: true,
        };
        await putInStore('classes', item);
        await queueUpsert(
          'classes',
          item.id,
          item as unknown as Record<string, unknown>
        );
      }
      for (const s of payload.subjects || []) {
        const item = {...s, ownerUid: uid, updatedAt: ts, pendingSync: true};
        await putInStore('subjects', item);
        await queueUpsert(
          'subjects',
          item.id,
          item as unknown as Record<string, unknown>
        );
      }
      for (const s of payload.schedules || []) {
        const item = {...s, ownerUid: uid, updatedAt: ts, pendingSync: true};
        await putInStore('schedules', item);
        await queueUpsert(
          'schedules',
          item.id,
          item as unknown as Record<string, unknown>
        );
      }
      for (const t of payload.tasks || []) {
        const item = {...t, ownerUid: uid, updatedAt: ts, pendingSync: true};
        await putInStore('tasks', item);
        await queueUpsert(
          'tasks',
          item.id,
          item as unknown as Record<string, unknown>
        );
      }
      for (const n of payload.notes || []) {
        const item = {...n, ownerUid: uid, updatedAt: ts, pendingSync: true};
        await putInStore('notes', item);
        await queueUpsert(
          'notes',
          item.id,
          item as unknown as Record<string, unknown>
        );
      }
      for (const e of payload.events || []) {
        const item = {...e, ownerUid: uid, updatedAt: ts, pendingSync: true};
        await putInStore('events', item);
        await queueUpsert(
          'events',
          item.id,
          item as unknown as Record<string, unknown>
        );
      }
      if (payload.attachments) {
        for (const a of payload.attachments) {
          const {base64Data, ...metaOnly} = a;
          const meta: AttachmentMeta = {
            ...metaOnly,
            ownerUid: uid,
          };
          await putInStore('attachments', meta);
          if (base64Data) {
            const bin = atob(base64Data);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) {
              arr[i] = bin.charCodeAt(i);
            }
            await saveAttachmentBlob(
              meta.id,
              meta.fileName,
              meta.mimeType,
              new Blob([arr], {type: meta.mimeType})
            );
          }
        }
      }
      if (payload.settings) {
        await updateSettings({
          ...payload.settings,
          ownerUid: uid,
          id: 'preferences',
        });
      }

      await loadLocalData(uid);
      scheduleBackgroundSync();
    },
    [uid, updateSettings, loadLocalData, scheduleBackgroundSync]
  );

  const connectGoogleFallback = useCallback(async () => {
    try {
      const user = await signInWithGoogleFallback();
      if (user) {
        setUid(user.uid);
        setAuthStatus('authenticated');
        pushToast({
          title: 'Sinkronisasi cloud aktif',
          variant: 'success',
        });
      }
    } catch {
      pushToast({
        title: 'Gagal menghubungkan akun cloud',
        description: 'Coba lagi beberapa saat atau aktifkan Anonymous Auth.',
        variant: 'danger',
      });
    }
  }, [pushToast]);

  const value = useMemo<ClassMateContextValue>(
    () => ({
      uid,
      authStatus,
      isLoading,
      isOnline,
      syncState,
      pendingSyncCount,
      lastSyncedAt,
      conflicts,
      settings,
      allClasses,
      classes,
      activeClass,
      subjects,
      schedules,
      tasks,
      notes,
      events,
      activeSubjects,
      activeSchedules,
      activeTasks,
      activeNotes,
      activeEvents,
      history,
      attachments,
      toasts,
      now,
      setTheme,
      updateSettings,
      selectClass,
      createClass,
      renameClass,
      toggleClassActive,
      getClassImpactCounts,
      deleteClass,
      importClassSchedulesBatch,
      addClassOption,
      syncNow,
      resolveConflict,
      connectGoogleFallback,
      dismissToast,
      pushToast,
      saveSubject,
      deleteSubject,
      saveScheduleItem,
      deleteScheduleItem,
      replaceClassSchedule,
      saveTask,
      updateTaskStatus,
      deleteTask,
      importConfirmedTasks,
      saveNote,
      deleteNote,
      saveEvent,
      deleteEvent,
      addAttachment,
      openAttachment,
      removeAttachment,
      restoreHistoryEntry,
      buildBackupPayload,
      applyBackupPayload,
      firebaseProjectInfo: getFirebaseProjectInfo(),
    }),
    [
      uid,
      authStatus,
      isLoading,
      isOnline,
      syncState,
      pendingSyncCount,
      lastSyncedAt,
      conflicts,
      settings,
      allClasses,
      classes,
      activeClass,
      subjects,
      schedules,
      tasks,
      notes,
      events,
      activeSubjects,
      activeSchedules,
      activeTasks,
      activeNotes,
      activeEvents,
      history,
      attachments,
      toasts,
      now,
      setTheme,
      updateSettings,
      selectClass,
      createClass,
      renameClass,
      toggleClassActive,
      getClassImpactCounts,
      deleteClass,
      importClassSchedulesBatch,
      addClassOption,
      syncNow,
      resolveConflict,
      connectGoogleFallback,
      dismissToast,
      pushToast,
      saveSubject,
      deleteSubject,
      saveScheduleItem,
      deleteScheduleItem,
      replaceClassSchedule,
      saveTask,
      updateTaskStatus,
      deleteTask,
      importConfirmedTasks,
      saveNote,
      deleteNote,
      saveEvent,
      deleteEvent,
      addAttachment,
      openAttachment,
      removeAttachment,
      restoreHistoryEntry,
      buildBackupPayload,
      applyBackupPayload,
    ]
  );

  return (
    <ClassMateContext.Provider value={value}>
      {children}
    </ClassMateContext.Provider>
  );
};

export function useClassMate(): ClassMateContextValue {
  const ctx = useContext(ClassMateContext);
  if (!ctx) {
    throw new Error('useClassMate must be used inside ClassMateProvider');
  }
  return ctx;
}
