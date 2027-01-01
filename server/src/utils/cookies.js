import env from '../config/env.js';

export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  };
}

export function clearCookieOptions() {
  return authCookieOptions();
}
