import env from '../config/env.js';
import { daysFromToday } from '../utils/dates.js';

export const EXPIRY_STATUSES = ['valid', 'expiring_soon', 'expired'];

/**
 * Status rules:
 * - Expired: expiry date is today or earlier (remaining days <= 0)
 * - Expiring Soon: 1 to 90 days remaining
 * - Valid: more than 90 days remaining
 */
export function getExpiryInfo(expiryDate, now = new Date(), timeZone = env.appTimezone) {
  const daysUntilExpiry = daysFromToday(expiryDate, now, timeZone);
  if (!Number.isFinite(daysUntilExpiry)) {
    throw new Error('Cannot calculate expiry status for an invalid date.');
  }

  let status = 'valid';
  if (daysUntilExpiry <= 0) status = 'expired';
  else if (daysUntilExpiry <= env.expiringSoonDays) status = 'expiring_soon';

  return { daysUntilExpiry, status };
}
