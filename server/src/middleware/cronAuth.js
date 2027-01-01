import crypto from 'node:crypto';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';

export function verifyCronSecret(req, _res, next) {
  const provided = req.get('x-cron-secret') || '';
  const expected = env.cronSecret || '';
  if (!expected) {
    next(new ApiError(503, 'Cron endpoint is not configured.'));
    return;
  }

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    next(new ApiError(401, 'Invalid cron secret.'));
    return;
  }
  next();
}
