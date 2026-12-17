import type {
  AcademicEvent,
  ScheduleItem,
  TaskItem,
} from '../types/classmate';
import {getTodayDayName, timeToMinutes} from '../utils/scheduleUtils';

const SENT_REMINDERS_KEY = 'classmate_sent_reminders_v1';

function getSentSet(): Set<string> {
  try {
    const raw = sessionStorage.getItem(SENT_REMINDERS_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function markSent(key: string) {
  try {
    const set = getSentSet();
    set.add(key);
    const trimmed = Array.from(set).slice(-100);
    sessionStorage.setItem(SENT_REMINDERS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export async function sendLocalNotification(
  title: string,
  body: string,
  tag: string
): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/favicon-32x32.png',
          tag,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
  } catch {
    // Silently ignore if browser blocks background notification in iframe
  }
}

export function checkAndTriggerReminders(params: {
  enabled: boolean;
  leadMinutes: number;
  activeClassId: string;
  activeClassName: string;
  schedules: ScheduleItem[];
  tasks: TaskItem[];
  events: AcademicEvent[];
}): void {
  if (
    !params.enabled ||
    (!params.activeClassId && !params.activeClassName) ||
    !isNotificationSupported() ||
    Notification.permission !== 'granted'
  ) {
    return;
  }

  const matchesClass = (item: {classId?: string; className?: string}) => {
    if (item.classId) return item.classId === params.activeClassId;
    if (item.className) return item.className === params.activeClassName;
    return false;
  };

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
  const todayDay = getTodayDayName(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const sent = getSentSet();

  // 1. Schedule reminders
  if (todayDay) {
    const todayClasses = params.schedules.filter(
      (s) =>
        !s.deletedAt &&
        !s.isBreak &&
        matchesClass(s) &&
        s.day === todayDay
    );
    for (const item of todayClasses) {
      const startMin = timeToMinutes(item.startTime);
      const diff = startMin - nowMinutes;
      if (diff >= 0 && diff <= params.leadMinutes) {
        const key = `sched_${todayStr}_${item.id}_${params.leadMinutes}`;
        if (!sent.has(key)) {
          markSent(key);
          void sendLocalNotification(
            `Sebentar lagi: ${item.subjectName}`,
            `Mulai pukul ${item.startTime}${item.room ? ` di ${item.room}` : ''}`,
            key
          );
        }
      }
    }
  }

  // 2. Task deadline reminders today
  const dueTodayTasks = params.tasks.filter(
    (t) =>
      !t.deletedAt &&
      t.status !== 'done' &&
      t.dueDate === todayStr &&
      matchesClass(t)
  );
  for (const task of dueTodayTasks) {
    const targetMin = task.dueTime ? timeToMinutes(task.dueTime) : 18 * 60;
    const diff = targetMin - nowMinutes;
    if (diff >= 0 && diff <= Math.max(params.leadMinutes, 30)) {
      const key = `task_${todayStr}_${task.id}_${params.leadMinutes}`;
      if (!sent.has(key)) {
        markSent(key);
        void sendLocalNotification(
          `Deadline Tugas: ${task.title}`,
          `${task.subjectName ? `${task.subjectName} · ` : ''}Tenggat ${
            task.dueTime || 'hari ini'
          }`,
          key
        );
      }
    }
  }

  // 3. Academic events today
  const todayEvents = params.events.filter(
    (e) => !e.deletedAt && e.date === todayStr && matchesClass(e)
  );
  for (const ev of todayEvents) {
    const targetMin = ev.startTime ? timeToMinutes(ev.startTime) : 8 * 60;
    const diff = targetMin - nowMinutes;
    if (diff >= 0 && diff <= Math.max(params.leadMinutes, 30)) {
      const key = `event_${todayStr}_${ev.id}_${params.leadMinutes}`;
      if (!sent.has(key)) {
        markSent(key);
        void sendLocalNotification(
          `Agenda Hari Ini: ${ev.title}`,
          `${ev.startTime ? `Pukul ${ev.startTime}` : 'Sepanjang hari'}${
            ev.location ? ` · ${ev.location}` : ''
          }`,
          key
        );
      }
    }
  }
}
