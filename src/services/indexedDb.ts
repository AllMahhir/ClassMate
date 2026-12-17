import {openDB, type DBSchema, type IDBPDatabase} from 'idb';
import type {
  AcademicEvent,
  AttachmentMeta,
  HistoryEntry,
  NoteItem,
  ScheduleItem,
  SchoolClass,
  SubjectItem,
  SyncQueueMutation,
  TaskItem,
  UserSettings,
} from '../types/classmate';

interface AttachmentBlobRecord {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt: number;
}

interface MetaRecord {
  key: string;
  value: string | number;
}

interface ClassMateDB extends DBSchema {
  classes: {key: string; value: SchoolClass};
  subjects: {key: string; value: SubjectItem};
  schedules: {key: string; value: ScheduleItem};
  tasks: {key: string; value: TaskItem};
  notes: {key: string; value: NoteItem};
  events: {key: string; value: AcademicEvent};
  settings: {key: string; value: UserSettings};
  history: {key: string; value: HistoryEntry};
  attachments: {key: string; value: AttachmentMeta};
  attachmentBlobs: {key: string; value: AttachmentBlobRecord};
  syncQueue: {key: string; value: SyncQueueMutation};
  meta: {key: string; value: MetaRecord};
}

const DB_NAME = 'classmate_db_v1';
const DB_VERSION = 2;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

let dbPromise: Promise<IDBPDatabase<ClassMateDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<ClassMateDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ClassMateDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('classes'))
          db.createObjectStore('classes', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('subjects'))
          db.createObjectStore('subjects', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('schedules'))
          db.createObjectStore('schedules', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('tasks'))
          db.createObjectStore('tasks', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('notes'))
          db.createObjectStore('notes', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('events'))
          db.createObjectStore('events', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('settings'))
          db.createObjectStore('settings', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('history'))
          db.createObjectStore('history', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('attachments'))
          db.createObjectStore('attachments', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('attachmentBlobs'))
          db.createObjectStore('attachmentBlobs', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('syncQueue'))
          db.createObjectStore('syncQueue', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('meta'))
          db.createObjectStore('meta', {keyPath: 'key'});
      },
    });
  }
  return dbPromise;
}

export async function getOrCreateLocalDeviceUid(): Promise<string> {
  const db = await getDB();
  const existing = await db.get('meta', 'localDeviceUid');
  if (existing && typeof existing.value === 'string') {
    return existing.value;
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const uid = `cm_${hex}`;
  await db.put('meta', {key: 'localDeviceUid', value: uid});
  return uid;
}

export async function getMetaValue(key: string): Promise<string | number | null> {
  const db = await getDB();
  const row = await db.get('meta', key);
  return row ? row.value : null;
}

export async function setMetaValue(key: string, value: string | number): Promise<void> {
  const db = await getDB();
  await db.put('meta', {key, value});
}

type EntityStoreName =
  | 'classes'
  | 'subjects'
  | 'schedules'
  | 'tasks'
  | 'notes'
  | 'events'
  | 'settings'
  | 'history'
  | 'attachments';

export async function getAllFromStore<K extends EntityStoreName>(
  storeName: K
): Promise<ClassMateDB[K]['value'][]> {
  const db = await getDB();
  return db.getAll(storeName);
}

export async function putInStore<K extends EntityStoreName>(
  storeName: K,
  item: ClassMateDB[K]['value']
): Promise<void> {
  const db = await getDB();
  await db.put(storeName, item);
}

export async function deleteFromStore<K extends EntityStoreName>(
  storeName: K,
  id: string
): Promise<void> {
  const db = await getDB();
  await db.delete(storeName, id);
}

export async function clearStore<K extends EntityStoreName>(storeName: K): Promise<void> {
  const db = await getDB();
  await db.clear(storeName);
}

// Attachment Blobs (Offline support)
export async function saveAttachmentBlob(
  id: string,
  fileName: string,
  mimeType: string,
  blob: Blob
): Promise<void> {
  const db = await getDB();
  await db.put('attachmentBlobs', {
    id,
    fileName,
    mimeType,
    size: blob.size,
    blob,
    createdAt: Date.now(),
  });
}

export async function getAttachmentBlob(
  id: string
): Promise<AttachmentBlobRecord | undefined> {
  const db = await getDB();
  return db.get('attachmentBlobs', id);
}

export async function deleteAttachmentBlob(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('attachmentBlobs', id);
}

export async function getAllAttachmentBlobs(): Promise<AttachmentBlobRecord[]> {
  const db = await getDB();
  return db.getAll('attachmentBlobs');
}

// Sync Queue
export async function getSyncQueue(): Promise<SyncQueueMutation[]> {
  const db = await getDB();
  const list = await db.getAll('syncQueue');
  return list.sort((a, b) => a.createdAt - b.createdAt);
}

export async function enqueueSyncMutation(
  mutation: SyncQueueMutation
): Promise<void> {
  const db = await getDB();
  await db.put('syncQueue', mutation);
}

export async function removeSyncMutation(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('syncQueue', id);
}

export async function clearSyncQueue(): Promise<void> {
  const db = await getDB();
  await db.clear('syncQueue');
}

// 30-Day History Retention & Permanent Purge of Expired Soft-Deleted Records
export async function pruneExpiredHistoryAndDeleted(): Promise<void> {
  const db = await getDB();
  const now = Date.now();

  const historyList = await db.getAll('history');
  const expiredHistory = historyList.filter((h) => h.expiresAt <= now);
  if (expiredHistory.length > 0) {
    const tx = db.transaction('history', 'readwrite');
    for (const h of expiredHistory) {
      await tx.store.delete(h.id);
    }
    await tx.done;
  }

  // Cap history length to 400 recent entries max to keep storage healthy
  const remaining = (await db.getAll('history')).sort(
    (a, b) => b.timestamp - a.timestamp
  );
  if (remaining.length > 400) {
    const tx = db.transaction('history', 'readwrite');
    for (const item of remaining.slice(400)) {
      await tx.store.delete(item.id);
    }
    await tx.done;
  }

  // Permanently purge soft-deleted entities past 30 days
  const storesToPurge: Array<
    'classes' | 'subjects' | 'schedules' | 'tasks' | 'notes' | 'events'
  > = ['classes', 'subjects', 'schedules', 'tasks', 'notes', 'events'];
  for (const s of storesToPurge) {
    const items = await db.getAll(s);
    const toDelete = items.filter(
      (item) => typeof item.deletedAt === 'number' && now - item.deletedAt > THIRTY_DAYS_MS
    );
    if (toDelete.length > 0) {
      const tx = db.transaction(s, 'readwrite');
      for (const item of toDelete) {
        await tx.store.delete(item.id);
      }
      await tx.done;
    }
  }
}

export async function getStorageSummary(): Promise<{
  totalBytes: number;
  attachmentBytes: number;
  attachmentCount: number;
  recordCount: number;
}> {
  const db = await getDB();
  const [classes, subjects, schedules, tasks, notes, events, history, blobs] =
    await Promise.all([
      db.getAll('classes'),
      db.getAll('subjects'),
      db.getAll('schedules'),
      db.getAll('tasks'),
      db.getAll('notes'),
      db.getAll('events'),
      db.getAll('history'),
      db.getAll('attachmentBlobs'),
    ]);

  const jsonBytes = new Blob([
    JSON.stringify({classes, subjects, schedules, tasks, notes, events, history}),
  ]).size;
  const attachmentBytes = blobs.reduce((acc, b) => acc + (b.size || 0), 0);

  return {
    totalBytes: jsonBytes + attachmentBytes,
    attachmentBytes,
    attachmentCount: blobs.length,
    recordCount:
      classes.length +
      subjects.length +
      schedules.length +
      tasks.length +
      notes.length +
      events.length,
  };
}
