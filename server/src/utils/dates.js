import env from '../config/env.js';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnly(value) {
  if (typeof value !== 'string' || !DATE_ONLY_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Convert a date-only string (YYYY-MM-DD) or Date to UTC midnight.
 * The calendar day is preserved; no local timezone offset is applied.
 */
export function startOfUTCDate(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  if (typeof value === 'string') {
    const candidate = value.length > 10 && value.includes('T') ? value.slice(0, 10) : value;
    if (!isValidDateOnly(candidate)) return null;
    return new Date(`${candidate}T00:00:00.000Z`);
  }
  return null;
}

/** Today's calendar date in the configured app timezone, returned as UTC midnight. */
export function todayFor(now = new Date(), timeZone = env.appTimezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return new Date(`${get('year')}-${get('month')}-${get('day')}T00:00:00.000Z`);
}

/** Whole calendar days from `from` to `to`. Positive means `to` is later. */
export function daysBetween(from, to) {
  const start = startOfUTCDate(from);
  const end = startOfUTCDate(to);
  if (!start || !end) return NaN;
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

export function daysFromToday(date, now = new Date(), timeZone = env.appTimezone) {
  return daysBetween(todayFor(now, timeZone), date);
}

export function addCalendarDays(date, amount) {
  const start = startOfUTCDate(date);
  return new Date(start.getTime() + amount * MS_PER_DAY);
}

export function toISODate(date) {
  const start = startOfUTCDate(date);
  return start ? start.toISOString().slice(0, 10) : null;
}

export function formatDateLabel(date, fallback = 'Not set') {
  const start = startOfUTCDate(date);
  if (!start) return fallback;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(start);
}

export function sameCalendarDay(a, b) {
  const first = startOfUTCDate(a);
  const second = startOfUTCDate(b);
  if (!first || !second) return false;
  return first.getTime() === second.getTime();
}
