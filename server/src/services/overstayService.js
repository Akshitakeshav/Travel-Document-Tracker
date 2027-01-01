import env from '../config/env.js';
import {
  addCalendarDays,
  daysBetween,
  formatDateLabel,
  startOfUTCDate,
  toISODate,
  todayFor,
} from '../utils/dates.js';

/**
 * Overstay warning for visa records.
 *
 * The last allowed day is the earlier of:
 * - entry date + permittedStayDays - 1 (the entry day counts as day 1), and
 * - the visa expiry date.
 *
 * An overstay starts on the day after the last allowed day. A warning is also
 * returned when the last allowed day is today or within the next 7 days.
 * No warning is produced without an entry date or when entry is in the future.
 */
export function getOverstayWarning(document, now = new Date(), timeZone = env.appTimezone) {
  if (!document || document.type !== 'visa' || !document.entryDate) return null;

  const entry = startOfUTCDate(document.entryDate);
  const expiry = startOfUTCDate(document.expiryDate);
  if (!entry || !expiry) return null;

  const today = todayFor(now, timeZone);
  if (entry.getTime() > today.getTime()) return null;

  const limits = [];
  if (Number.isInteger(document.permittedStayDays) && document.permittedStayDays > 0) {
    limits.push({
      until: addCalendarDays(entry, document.permittedStayDays - 1),
      basis: 'permitted stay',
    });
  }
  limits.push({ until: expiry, basis: 'visa expiry' });
  limits.sort((a, b) => a.until.getTime() - b.until.getTime());

  const earliest = limits[0];
  const allowedUntil = earliest.until;
  const tied = limits.filter((limit) => limit.until.getTime() === allowedUntil.getTime());
  const basis = tied.map((limit) => limit.basis).join(' and ');
  const label = formatDateLabel(allowedUntil);

  const daysOverstayed = daysBetween(allowedUntil, today);
  if (daysOverstayed > 0) {
    return {
      level: 'overstay',
      daysOverstayed,
      daysRemaining: 0,
      allowedUntil: toISODate(allowedUntil),
      allowedUntilLabel: label,
      basis,
      message: `Overstay warning: your allowed stay ended on ${label} (${basis}). You are ${daysOverstayed} day${daysOverstayed === 1 ? '' : 's'} past it.`,
    };
  }

  const daysRemaining = daysBetween(today, allowedUntil);
  if (daysRemaining <= 7) {
    return {
      level: 'at_risk',
      daysOverstayed: 0,
      daysRemaining,
      allowedUntil: toISODate(allowedUntil),
      allowedUntilLabel: label,
      basis,
      message:
        daysRemaining === 0
          ? `Your allowed stay ends today (${label}, ${basis}).`
          : `Your allowed stay ends in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} on ${label} (${basis}).`,
    };
  }

  return null;
}
