import { isAllowedClientOrigin } from '../config/env.js';
import ApiError from '../utils/ApiError.js';

/**
 * CSRF protection for cookie-authenticated state changes. Browsers send an
 * Origin header on cross-site POST/PUT/PATCH/DELETE requests. Server-to-server
 * calls (the protected cron endpoint) have no Origin or Referer and pass.
 */
export function verifyRequestOrigin(req, _res, next) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    next();
    return;
  }

  const origin = req.get('origin');
  if (origin) {
    if (!isAllowedClientOrigin(origin)) {
      next(new ApiError(403, 'This request origin is not allowed.'));
      return;
    }
    next();
    return;
  }

  const referer = req.get('referer');
  if (referer) {
    try {
      if (!isAllowedClientOrigin(new URL(referer).origin)) {
        next(new ApiError(403, 'This request origin is not allowed.'));
        return;
      }
    } catch {
      next(new ApiError(403, 'This request origin is not allowed.'));
      return;
    }
  }

  next();
}
