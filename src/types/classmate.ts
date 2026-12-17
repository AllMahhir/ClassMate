export type ThemeMode = 'light' | 'dark';

export type DayOfWeek = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type EventType = 'exam' | 'agenda' | 'activity';

export type HistoryEntityType =
  | 'class'
  | 'schedule'
  | 'task'
  | 'note'
  | 'subject'
  | 'event';

export type HistoryActionType = 'created' | 'updated' | 'deleted' | 'restored';

export type SyncState = 'online' | 'offline' | 'syncing' | 'sync_failed';

export type NoteSaveState = 'saving' | 'saved' | 'pending_sync' | 'error';

export type NavTab =
  | 'dashboard'
  | 'classes'
  | 'schedule'
  | 'tasks'
  | 'notes'
  | 'calendar'
  | 'subjects'
  | 'settings';

export interface SchoolClass {
  id: string;
  ownerUid: string;
  name: string;
  description?: string;
  academicYear?: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
  version: number;
  pendingSync?: boolean;
}

export interface SubjectItem {
  id: string;
  ownerUid: string;
  classId?: string;
  name: string;
  code?: string;
  teacher?: string;
  color?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
  version: number;
  pendingSync?: boolean;
}

export interface ScheduleItem {
  id: string;
  ownerUid: string;
  classId?: string;
  className: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectId?: string;
  subjectName: string;
  teacher?: string;
  room?: string;
  notes?: string;
  isBreak?: boolean;
  isSpecialEvent?: boolean;
  confidence?: ConfidenceLevel;
  needsReview?: boolean;
  reviewReason?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
  version: number;
  pendingSync?: boolean;
}

export interface AttachmentMeta {
  id: string;
  ownerUid: string;
  parentId: string;
  parentType: 'task' | 'note';
  fileName: string;
  mimeType: string;
  size: number;
  storagePath?: string;
  downloadUrl?: string;
  createdAt: number;
  cachedOffline?: boolean;
}

export interface TaskItem {
  id: string;
  ownerUid: string;
  classId?: string;
  title: string;
  subjectId?: string;
  subjectName?: string;
  description?: string;
  dueDate?: string;
  dueTime?: string;
  status: TaskStatus;
  attachmentIds?: string[];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
  version: number;
  pendingSync?: boolean;
}

export interface NoteItem {
  id: string;
  ownerUid: string;
  classId?: string;
  title: string;
  content: string;
  imageIds?: string[];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
  version: number;
  pendingSync?: boolean;
}

export interface AcademicEvent {
  id: string;
  ownerUid: string;
  classId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  type: EventType;
  description?: string;
  subjectName?: string;
  location?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
  version: number;
  pendingSync?: boolean;
}

export interface UserSettings {
  id: string;
  ownerUid: string;
  theme: ThemeMode;
  activeClassId?: string;
  activeClassName: string;
  classes?: string[];
  remindersEnabled: boolean;
  reminderLeadMinutes: number;
  fcmToken?: string;
  updatedAt: number;
}

export interface HistoryEntry {
  id: string;
  ownerUid: string;
  classId?: string;
  entityType: HistoryEntityType;
  entityId: string;
  entityTitle: string;
  action: HistoryActionType;
  timestamp: number;
  expiresAt: number; // +30 days
  beforeSnapshot?: string;
  afterSnapshot?: string;
}

export interface SyncQueueMutation {
  id: string;
  collection:
    | 'classes'
    | 'subjects'
    | 'schedules'
    | 'tasks'
    | 'notes'
    | 'events'
    | 'settings'
    | 'history'
    | 'attachments';
  docId: string;
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  createdAt: number;
  retryCount: number;
  lastError?: string;
}

export interface SyncConflict {
  id: string;
  collection: 'classes' | 'subjects' | 'schedules' | 'tasks' | 'notes' | 'events';
  docId: string;
  title: string;
  localVersion: Record<string, unknown>;
  remoteVersion: Record<string, unknown>;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
}

export interface DetectedClassCandidate {
  name: string;
  confidence: ConfidenceLevel;
  note?: string;
}

export interface TeacherLegendEntry {
  code: string;
  teacher: string;
  subject: string;
}

export interface DetectClassesResponse {
  documentToken?: string;
  detectedClasses: DetectedClassCandidate[];
  teacherLegend?: TeacherLegendEntry[];
  unreadableNotes: string[];
}

export interface ExtractedScheduleDraft {
  tempId: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacher: string;
  room: string;
  notes: string;
  isBreak: boolean;
  isSpecialEvent: boolean;
  confidence: ConfidenceLevel;
  needsReview: boolean;
  reviewReason?: string;
}

export interface ScanScheduleClassResult {
  className: string;
  items: ExtractedScheduleDraft[];
  unreadableNotes: string[];
  conflicts: Array<{
    day: DayOfWeek;
    message: string;
    indices: number[];
  }>;
}

export interface ScanScheduleResponse {
  selectedClass?: string;
  detectedClasses: string[];
  items: ExtractedScheduleDraft[];
  unreadableNotes: string[];
  conflicts: Array<{
    day: DayOfWeek;
    message: string;
    indices: number[];
  }>;
  results?: ScanScheduleClassResult[];
}

export interface ExtractedTaskDraft {
  tempId: string;
  title: string;
  subjectName: string;
  description: string;
  dueDate: string;
  dueTime: string;
  confidence: ConfidenceLevel;
  needsReview: boolean;
}

export interface ImportTasksResponse {
  tasks: ExtractedTaskDraft[];
  unreadableNotes: string[];
}

export interface ClassMateBackupPayload {
  app: 'ClassMate';
  schemaVersion: number;
  exportedAt: number;
  settings: UserSettings;
  classes?: SchoolClass[];
  subjects: SubjectItem[];
  schedules: ScheduleItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  events: AcademicEvent[];
  attachments?: Array<AttachmentMeta & {base64Data?: string}>;
}
