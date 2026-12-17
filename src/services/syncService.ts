import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {getDownloadURL, ref, uploadBytes} from 'firebase/storage';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from './firebase';
import {
  enqueueSyncMutation,
  getAllFromStore,
  getAttachmentBlob,
  getSyncQueue,
  putInStore,
  removeSyncMutation,
  setMetaValue,
} from './indexedDb';
import type {
  AcademicEvent,
  AttachmentMeta,
  HistoryEntry,
  NoteItem,
  ScheduleItem,
  SchoolClass,
  SubjectItem,
  SyncConflict,
  SyncQueueMutation,
  TaskItem,
  UserSettings,
} from '../types/classmate';

type SyncableCollection = SyncQueueMutation['collection'];

export function createId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

function stripLocalOnlyFields(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'pendingSync' || k === 'cachedOffline' || v === undefined) {
      continue;
    }
    clean[k] = v;
  }
  return clean;
}

export async function ensureUserProfileDoc(
  uid: string,
  activeClassName: string,
  activeClassId = ''
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !navigator.onLine) {
    return;
  }
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const now = Date.now();
  try {
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        activeClassId,
        activeClassName,
        createdAt: now,
        updatedAt: now,
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
    } else if (
      snap.data()?.activeClassName !== activeClassName ||
      (snap.data()?.activeClassId || '') !== activeClassId
    ) {
      await updateDoc(userRef, {
        activeClassId,
        activeClassName,
        updatedAt: now,
        serverUpdatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function queueUpsert(
  col: SyncableCollection,
  docId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const mutation: SyncQueueMutation = {
    id: `${col}:${docId}`,
    collection: col,
    docId,
    operation: 'upsert',
    payload: stripLocalOnlyFields(payload),
    createdAt: Date.now(),
    retryCount: 0,
  };
  await enqueueSyncMutation(mutation);
}

export async function queueDelete(
  col: SyncableCollection,
  docId: string
): Promise<void> {
  const mutation: SyncQueueMutation = {
    id: `${col}:${docId}`,
    collection: col,
    docId,
    operation: 'delete',
    payload: {},
    createdAt: Date.now(),
    retryCount: 0,
  };
  await enqueueSyncMutation(mutation);
}

export async function uploadAttachmentToCloud(
  uid: string,
  meta: AttachmentMeta
): Promise<AttachmentMeta> {
  if (!auth.currentUser || !navigator.onLine) {
    return meta;
  }
  const blobRecord = await getAttachmentBlob(meta.id);
  if (!blobRecord) {
    return meta;
  }

  try {
    const storagePath = `users/${uid}/attachments/${meta.id}_${meta.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, blobRecord.blob, {
      contentType: meta.mimeType,
    });
    const downloadUrl = await getDownloadURL(storageRef);
    const updated: AttachmentMeta = {
      ...meta,
      storagePath,
      downloadUrl,
      cachedOffline: true,
    };
    await putInStore('attachments', updated);
    return updated;
  } catch {
    // Keep attachment locally cached if Firebase Storage bucket rules or service aren't active yet
    return meta;
  }
}

export async function flushSyncQueue(uid: string): Promise<{
  syncedCount: number;
  failedCount: number;
  lastError?: string;
}> {
  if (!navigator.onLine || !auth.currentUser || auth.currentUser.uid !== uid) {
    return {syncedCount: 0, failedCount: 0};
  }

  const queue = await getSyncQueue();
  if (queue.length === 0) {
    await setMetaValue('lastSyncedAt', Date.now());
    return {syncedCount: 0, failedCount: 0};
  }

  let syncedCount = 0;
  let failedCount = 0;
  let lastError: string | undefined;

  for (const item of queue) {
    const path = `users/${uid}/${item.collection}/${item.docId}`;
    const docRef = doc(db, 'users', uid, item.collection, item.docId);

    try {
      if (item.operation === 'delete') {
        await deleteDoc(docRef);
      } else {
        // Upload attachment blob if syncing an attachment without downloadUrl
        if (item.collection === 'attachments' && !item.payload.downloadUrl) {
          const updatedMeta = await uploadAttachmentToCloud(
            uid,
            item.payload as unknown as AttachmentMeta
          );
          item.payload = stripLocalOnlyFields(
            updatedMeta as unknown as Record<string, unknown>
          );
        }

        const existingSnap = await getDoc(docRef);
        const payload: Record<string, unknown> = {
          ...stripLocalOnlyFields(item.payload),
          ownerUid: uid,
          serverUpdatedAt: serverTimestamp(),
        };
        if (existingSnap.exists()) {
          payload.serverCreatedAt =
            existingSnap.data()?.serverCreatedAt || serverTimestamp();
        } else {
          payload.serverCreatedAt = serverTimestamp();
        }

        await setDoc(docRef, payload);

        // Clear pendingSync flag locally if present
        if (
          item.collection === 'classes' ||
          item.collection === 'subjects' ||
          item.collection === 'schedules' ||
          item.collection === 'tasks' ||
          item.collection === 'notes' ||
          item.collection === 'events'
        ) {
          const localItems = await getAllFromStore(item.collection);
          const match = localItems.find((x) => x.id === item.docId);
          if (match && match.pendingSync) {
            await putInStore(item.collection, {
              ...match,
              pendingSync: false,
            } as never);
          }
        }
      }

      await removeSyncMutation(item.id);
      syncedCount += 1;
    } catch (error) {
      failedCount += 1;
      lastError =
        error instanceof Error ? error.message : 'Gagal menyinkronkan data.';
      await enqueueSyncMutation({
        ...item,
        retryCount: item.retryCount + 1,
        lastError,
      });
      if (
        error instanceof Error &&
        error.message.includes('Missing or insufficient permissions')
      ) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    }
  }

  if (failedCount === 0) {
    await setMetaValue('lastSyncedAt', Date.now());
  }

  return {syncedCount, failedCount, lastError};
}

export async function pullFromFirestore(uid: string): Promise<{
  conflicts: SyncConflict[];
}> {
  const conflicts: SyncConflict[] = [];
  if (!navigator.onLine || !auth.currentUser || auth.currentUser.uid !== uid) {
    return {conflicts};
  }

  const queue = await getSyncQueue();
  const pendingIds = new Set(queue.map((q) => q.id));

  const collections: Array<{
    name: 'classes' | 'subjects' | 'schedules' | 'tasks' | 'notes' | 'events';
    labelField: string;
  }> = [
    {name: 'classes', labelField: 'name'},
    {name: 'subjects', labelField: 'name'},
    {name: 'schedules', labelField: 'subjectName'},
    {name: 'tasks', labelField: 'title'},
    {name: 'notes', labelField: 'title'},
    {name: 'events', labelField: 'title'},
  ];

  for (const colInfo of collections) {
    const colPath = `users/${uid}/${colInfo.name}`;
    try {
      const q = query(
        collection(db, 'users', uid, colInfo.name),
        where('ownerUid', '==', uid),
        limit(250)
      );
      const snap = await getDocs(q);
      const localItems = await getAllFromStore(colInfo.name);
      const localMap = new Map(localItems.map((i) => [i.id, i]));

      for (const d of snap.docs) {
        const remote = stripLocalOnlyFields(d.data() as Record<string, unknown>);
        delete remote.serverCreatedAt;
        delete remote.serverUpdatedAt;

        const local = localMap.get(d.id) as
          | (
              | SchoolClass
              | SubjectItem
              | ScheduleItem
              | TaskItem
              | NoteItem
              | AcademicEvent
            )
          | undefined;

        if (!local) {
          await putInStore(colInfo.name, remote as never);
          continue;
        }

        const remoteUpdatedAt = Number(remote.updatedAt || 0);
        const localUpdatedAt = Number(local.updatedAt || 0);
        const hasPendingLocal =
          Boolean(local.pendingSync) || pendingIds.has(`${colInfo.name}:${d.id}`);

        if (hasPendingLocal && remoteUpdatedAt !== localUpdatedAt) {
          // Conflict detected — do NOT silently overwrite
          conflicts.push({
            id: `${colInfo.name}:${d.id}`,
            collection: colInfo.name,
            docId: d.id,
            title: String(
              remote[colInfo.labelField] ||
                (local as unknown as Record<string, unknown>)[
                  colInfo.labelField
                ] ||
                'Item'
            ),
            localVersion: stripLocalOnlyFields(
              local as unknown as Record<string, unknown>
            ),
            remoteVersion: remote,
            localUpdatedAt,
            remoteUpdatedAt,
          });
        } else if (remoteUpdatedAt > localUpdatedAt) {
          await putInStore(colInfo.name, remote as never);
        }
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Missing or insufficient permissions')
      ) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  }

  // Pull settings if newer
  try {
    const settingsQuery = query(
      collection(db, 'users', uid, 'settings'),
      where('ownerUid', '==', uid),
      limit(5)
    );
    const settingsSnap = await getDocs(settingsQuery);
    const localSettings = await getAllFromStore('settings');
    const localCurrent = localSettings[0];
    for (const d of settingsSnap.docs) {
      const remote = stripLocalOnlyFields(d.data() as Record<string, unknown>);
      delete remote.serverCreatedAt;
      delete remote.serverUpdatedAt;
      const remoteUpdatedAt = Number(remote.updatedAt || 0);
      if (!localCurrent || remoteUpdatedAt > localCurrent.updatedAt) {
        await putInStore('settings', remote as unknown as UserSettings);
      }
    }
  } catch {
    // Ignore settings pull failure when offline/unconfigured
  }

  // Pull history
  try {
    const historyQuery = query(
      collection(db, 'users', uid, 'history'),
      where('ownerUid', '==', uid),
      limit(200)
    );
    const historySnap = await getDocs(historyQuery);
    const localHistory = await getAllFromStore('history');
    const localIds = new Set(localHistory.map((h) => h.id));
    for (const d of historySnap.docs) {
      if (!localIds.has(d.id)) {
        const remote = stripLocalOnlyFields(d.data() as Record<string, unknown>);
        delete remote.serverCreatedAt;
        delete remote.serverUpdatedAt;
        await putInStore('history', remote as unknown as HistoryEntry);
      }
    }
  } catch {
    // Ignore history pull failure
  }

  return {conflicts};
}
