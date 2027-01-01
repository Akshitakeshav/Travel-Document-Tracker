import { isIP } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

function bool(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function number(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const clientUrls = [
  ...new Set(
    (process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  ),
];
const clientUrl = clientUrls[0] || '';
const dnsServers = (process.env.DNS_SERVERS || '')
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);
const jwtSecret = process.env.JWT_SECRET || (isTest ? 'test_jwt_secret_that_is_long_enough_for_tests_123' : '');
const encryptionKey = process.env.ENCRYPTION_KEY || (isTest ? 'a'.repeat(64) : '');
const cronSecret = process.env.CRON_SECRET || (isTest ? 'test_cron_secret_1234567890' : '');
const cookieSecure = bool(process.env.COOKIE_SECURE, isProduction);
const cookieSameSite = (process.env.COOKIE_SAMESITE || (isProduction ? 'none' : 'lax')).toLowerCase();
const emailProvider = (process.env.EMAIL_PROVIDER || 'brevo').toLowerCase();
const appTimezone = process.env.APP_TIMEZONE || 'UTC';
const reminderCronTimezone = process.env.REMINDER_CRON_TIMEZONE || appTimezone;

const allowedSameSite = ['lax', 'strict', 'none'];

const config = {
  nodeEnv,
  isProduction,
  isTest,
  port: number(process.env.PORT, 5000),
  host: process.env.HOST || '127.0.0.1',
  trustProxy: number(process.env.TRUST_PROXY, 0),
  mongoUri: process.env.MONGO_URI || '',
  clientUrl,
  clientUrls,
  dnsServers,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: 'svtd_token',
  cookieSecure,
  cookieSameSite,
  encryptionKey,
  bcryptRounds: number(process.env.BCRYPT_ROUNDS, 12),
  cronSecret,
  cronEnabled: bool(process.env.CRON_ENABLED, true),
  reminderCronSchedule: process.env.REMINDER_CRON_SCHEDULE || '0 8 * * *',
  reminderCronTimezone,
  appTimezone,
  emailProvider,
  brevoApiKey: process.env.BREVO_API_KEY || '',
  sendgridApiKey: process.env.SENDGRID_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || '',
  emailFromName: process.env.EMAIL_FROM_NAME || 'Smart Visa Tracker',
  adminName: process.env.ADMIN_NAME || 'Administrator',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  expiringSoonDays: 90,
  maxFileBytes: 5 * 1024 * 1024,
  pageLimit: 100,
};

function validateConfig() {
  if (isTest) return;

  const errors = [];
  if (!config.mongoUri) errors.push('MONGO_URI is required.');
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters.');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(config.encryptionKey)) {
    errors.push('ENCRYPTION_KEY must be 64 hex characters (32 random bytes).');
  }
  if (!allowedSameSite.includes(config.cookieSameSite)) {
    errors.push('COOKIE_SAMESITE must be lax, strict or none.');
  }
  if (config.cookieSameSite === 'none' && !config.cookieSecure) {
    errors.push('COOKIE_SAMESITE=none requires COOKIE_SECURE=true.');
  }
  if (!['brevo', 'sendgrid'].includes(config.emailProvider)) {
    errors.push('EMAIL_PROVIDER must be brevo or sendgrid.');
  }
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: config.appTimezone }).format(new Date());
    new Intl.DateTimeFormat('en-CA', { timeZone: config.reminderCronTimezone }).format(new Date());
  } catch {
    errors.push('APP_TIMEZONE and REMINDER_CRON_TIMEZONE must be valid IANA time zones.');
  }

  if (clientUrls.length === 0) errors.push('CLIENT_URL must include at least one origin.');
  if (dnsServers.some((server) => isIP(server) === 0)) {
    errors.push('DNS_SERVERS must be a comma-separated list of IP addresses.');
  }

  if (isProduction) {
    if (clientUrls.length !== 1) {
      errors.push('CLIENT_URL must be a single exact origin in production.');
    }
    if (clientUrls.some((origin) => !origin.startsWith('https://'))) {
      errors.push('CLIENT_URL must be an https origin in production.');
    }
    if (!config.cronSecret || config.cronSecret.length < 16) {
      errors.push('CRON_SECRET must be at least 16 characters in production.');
    }
    if (!config.emailFrom) errors.push('EMAIL_FROM is required in production.');
    if (config.emailProvider === 'brevo' && !config.brevoApiKey) {
      errors.push('BREVO_API_KEY is required when EMAIL_PROVIDER=brevo.');
    }
    if (config.emailProvider === 'sendgrid' && !config.sendgridApiKey) {
      errors.push('SENDGRID_API_KEY is required when EMAIL_PROVIDER=sendgrid.');
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid server configuration:\n- ${errors.join('\n- ')}`);
  }
}

validateConfig();

export function isAllowedClientOrigin(origin) {
  if (typeof origin !== 'string' || !origin) return false;
  return config.clientUrls.includes(origin.replace(/\/+$/, ''));
}

export const env = config;
export default env;
