import type { Status } from './types';

const DAY = 24 * 60 * 60 * 1000;

/** Parses a `YYYY-MM-DD` date as local midnight (not UTC). */
export function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function daysUntil(value: string): number {
  return Math.round((parseDateOnly(value).getTime() - startOfToday().getTime()) / DAY);
}

export function formatShortDate(value: string): string {
  const date = parseDateOnly(value);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export type DueTone = 'overdue' | 'today' | 'soon' | 'later' | 'done';

export interface DueInfo {
  tone: DueTone;
  label: string;
  title: string;
}

/** How urgent a due date is, plus a short label for the card badge. */
export function dueInfo(dueDate: string, status: Status): DueInfo {
  const days = daysUntil(dueDate);
  const full = formatShortDate(dueDate);
  if (status === 'done') return { tone: 'done', label: full, title: `Was due ${full}` };
  if (days < 0) {
    const n = Math.abs(days);
    return { tone: 'overdue', label: n === 1 ? '1 day late' : `${n} days late`, title: `Overdue since ${full}` };
  }
  if (days === 0) return { tone: 'today', label: 'Due today', title: `Due today, ${full}` };
  if (days === 1) return { tone: 'soon', label: 'Tomorrow', title: `Due tomorrow, ${full}` };
  if (days <= 3) {
    const weekday = parseDateOnly(dueDate).toLocaleDateString(undefined, { weekday: 'short' });
    return { tone: 'soon', label: weekday, title: `Due in ${days} days, ${full}` };
  }
  return { tone: 'later', label: full, title: `Due ${full}` };
}

export function isOverdue(dueDate: string | null, status: Status): boolean {
  return Boolean(dueDate) && status !== 'done' && daysUntil(dueDate!) < 0;
}

export function isDueSoon(dueDate: string | null, status: Status): boolean {
  if (!dueDate || status === 'done') return false;
  const d = daysUntil(dueDate);
  return d >= 0 && d <= 3;
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.round(diff / 1000);
  if (sec < 45) return 'just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return hr === 1 ? '1 hour ago' : `${hr} hours ago`;
  const day = Math.round(hr / 24);
  if (day === 1) return 'yesterday';
  if (day < 7) return `${day} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function fullTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
