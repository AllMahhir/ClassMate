import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type ScheduleItem,
} from '../types/classmate';

export function timeToMinutes(timeStr: string): number {
  const [h, m] = (timeStr || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function getTodayDayName(date = new Date()): DayOfWeek | null {
  const jsDay = date.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  if (jsDay === 0) return null;
  return DAYS_OF_WEEK[jsDay - 1] || null;
}

export function getNextDayName(current: DayOfWeek | null): DayOfWeek {
  if (!current) return 'Senin';
  const idx = DAYS_OF_WEEK.indexOf(current);
  if (idx === -1 || idx === DAYS_OF_WEEK.length - 1) return 'Senin';
  return DAYS_OF_WEEK[idx + 1];
}

export interface NextScheduleResult {
  status:
    | 'ongoing'
    | 'upcoming_today'
    | 'finished_today'
    | 'holiday'
    | 'no_schedule';
  currentItem?: ScheduleItem;
  nextItem?: ScheduleItem;
  nextDayName?: DayOfWeek;
  minutesUntil?: number;
  minutesRemaining?: number;
}

export function computeNextSchedule(
  schedules: ScheduleItem[],
  activeClassId: string,
  activeClassName: string,
  now = new Date()
): NextScheduleResult {
  if (!activeClassId && !activeClassName) {
    return {status: 'no_schedule'};
  }

  const activeSchedules = schedules.filter(
    (s) =>
      !s.deletedAt &&
      (s.classId
        ? s.classId === activeClassId
        : s.className === activeClassName)
  );

  if (activeSchedules.length === 0) {
    return {status: 'no_schedule'};
  }

  const todayName = getTodayDayName(now);
  if (!todayName) {
    const mondayItems = activeSchedules
      .filter((s) => s.day === 'Senin' && !s.isBreak)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    return {
      status: 'holiday',
      nextItem: mondayItems[0],
      nextDayName: 'Senin',
    };
  }

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayLessons = activeSchedules
    .filter((s) => s.day === todayName && !s.isBreak)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  if (todayLessons.length === 0) {
    // Look ahead up to 6 days for the next class
    let checkDay: DayOfWeek | null = todayName;
    for (let i = 0; i < 6; i += 1) {
      checkDay = getNextDayName(checkDay);
      const nextDayLessons = activeSchedules
        .filter((s) => s.day === checkDay && !s.isBreak)
        .sort(
          (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
        );
      if (nextDayLessons.length > 0) {
        return {
          status: 'holiday',
          nextItem: nextDayLessons[0],
          nextDayName: checkDay,
        };
      }
    }
    return {status: 'holiday'};
  }

  const ongoing = todayLessons.find(
    (item) =>
      nowMin >= timeToMinutes(item.startTime) &&
      nowMin < timeToMinutes(item.endTime)
  );
  const upcoming = todayLessons.find(
    (item) => timeToMinutes(item.startTime) > nowMin
  );

  if (ongoing) {
    return {
      status: 'ongoing',
      currentItem: ongoing,
      nextItem: upcoming,
      minutesRemaining: timeToMinutes(ongoing.endTime) - nowMin,
      minutesUntil: upcoming
        ? timeToMinutes(upcoming.startTime) - nowMin
        : undefined,
    };
  }

  if (upcoming) {
    return {
      status: 'upcoming_today',
      nextItem: upcoming,
      minutesUntil: timeToMinutes(upcoming.startTime) - nowMin,
    };
  }

  // All lessons today finished — look for next scheduled day
  let checkDay: DayOfWeek = todayName;
  for (let i = 0; i < 6; i += 1) {
    checkDay = getNextDayName(checkDay);
    const nextDayLessons = activeSchedules
      .filter((s) => s.day === checkDay && !s.isBreak)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    if (nextDayLessons.length > 0) {
      return {
        status: 'finished_today',
        nextItem: nextDayLessons[0],
        nextDayName: checkDay,
      };
    }
  }

  return {status: 'finished_today'};
}

export function getGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTodayDateString(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function findScheduleConflicts(items: ScheduleItem[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const day of DAYS_OF_WEEK) {
    const dayItems = items
      .filter((i) => !i.deletedAt && i.day === day)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    for (let i = 0; i < dayItems.length - 1; i += 1) {
      const a = dayItems[i];
      const b = dayItems[i + 1];
      if (timeToMinutes(a.endTime) > timeToMinutes(b.startTime)) {
        const msg = `Bentrok waktu dengan ${b.subjectName} (${b.startTime}-${b.endTime})`;
        map.set(a.id, msg);
        map.set(
          b.id,
          `Bentrok waktu dengan ${a.subjectName} (${a.startTime}-${a.endTime})`
        );
      }
    }
  }
  return map;
}
