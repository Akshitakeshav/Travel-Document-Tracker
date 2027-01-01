import { z } from 'zod';
import { DOCUMENT_TYPES } from '../models/Document.js';
import { TRIP_PURPOSES } from '../models/Trip.js';
import { SUPPORT_CATEGORIES } from '../models/SupportQuery.js';
import { EXPIRY_STATUSES } from '../services/expiryService.js';
import { isValidDateOnly } from '../utils/dates.js';

export const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');

export const idParamsSchema = z.object({ id: objectId }).strict();

const dateOnly = z
  .string()
  .trim()
  .refine(isValidDateOnly, 'Use a valid date in YYYY-MM-DD format.');

const emptyToNull = (value) => (value === '' || value === undefined ? null : value);

const nullableDate = z.preprocess(emptyToNull, dateOnly.nullable());
const nullableStay = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? null : value),
  z.coerce
    .number({ invalid_type_error: 'Permitted stay must be a number of days.' })
    .int('Permitted stay must be a whole number of days.')
    .min(1, 'Permitted stay must be at least 1 day.')
    .max(3650, 'Permitted stay must be 3650 days or less.')
    .nullable()
);

const booleanish = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === '1' || value === 1) return true;
  if (value === 'false' || value === '0' || value === 0) return false;
  return value;
}, z.boolean());

const nameField = z
  .string({ required_error: 'Name is required.' })
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(80, 'Name must be 80 characters or fewer.');

const emailField = z
  .string({ required_error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long.')
  .email('Enter a valid email address.');

const passwordField = z
  .string({ required_error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be 72 characters or fewer.')
  .regex(/[A-Za-z]/, 'Password must include at least one letter.')
  .regex(/\d/, 'Password must include at least one number.');

const documentNumberField = z
  .string({ required_error: 'Document number is required.' })
  .trim()
  .min(2, 'Document number must be at least 2 characters.')
  .max(60, 'Document number must be 60 characters or fewer.')
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9\-/ ]*$/,
    'Use letters, numbers, spaces, hyphens or slashes only.'
  );

const blankDocumentNumberToUndefined = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  documentNumberField.optional()
);

export const registerSchema = z
  .object({
    name: nameField,
    email: emailField,
    password: passwordField,
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailField,
    password: z.string({ required_error: 'Password is required.' }).min(1, 'Password is required.').max(72),
  })
  .strict();

export const updateProfileSchema = z.object({ name: nameField }).strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: 'Current password is required.' }).min(1, 'Current password is required.').max(72),
    newPassword: passwordField,
  })
  .strict();

// Documents (multipart form fields arrive as strings)
export const createDocumentSchema = z
  .object({
    type: z.enum(DOCUMENT_TYPES, { errorMap: () => ({ message: 'Choose a valid document type.' }) }),
    title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(100),
    documentNumber: documentNumberField,
    country: z.string().trim().max(80).optional().default(''),
    issueDate: dateOnly,
    expiryDate: dateOnly,
    entryDate: nullableDate.optional(),
    permittedStayDays: nullableStay.optional(),
    notes: z.string().trim().max(1000).optional().default(''),
  })
  .strict();

export const updateDocumentSchema = z
  .object({
    type: z.enum(DOCUMENT_TYPES).optional(),
    title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(100).optional(),
    documentNumber: blankDocumentNumberToUndefined,
    country: z.string().trim().max(80).optional(),
    issueDate: dateOnly.optional(),
    expiryDate: dateOnly.optional(),
    entryDate: nullableDate.optional(),
    permittedStayDays: nullableStay.optional(),
    notes: z.string().trim().max(1000).optional(),
    renewalNote: z.string().trim().max(500).optional(),
    removeFile: booleanish.optional(),
  })
  .strict();

export const documentListQuerySchema = z
  .object({
    type: z.enum(DOCUMENT_TYPES).optional(),
    status: z.enum(EXPIRY_STATUSES).optional(),
  })
  .strict();

// Trips
const tripCreateObject = {
  destinationCountry: z.string().trim().min(2, 'Destination country is required.').max(80),
  city: z.string().trim().max(80).optional().default(''),
  entryDate: dateOnly,
  exitDate: nullableDate.optional(),
  purpose: z.enum(TRIP_PURPOSES).optional().default('tourism'),
  visaDocument: objectId.nullable().optional(),
  notes: z.string().trim().max(1000).optional().default(''),
};

export const createTripSchema = z.object(tripCreateObject).strict();

export const updateTripSchema = z
  .object({
    destinationCountry: z.string().trim().min(2, 'Destination country is required.').max(80).optional(),
    city: z.string().trim().max(80).optional(),
    entryDate: dateOnly.optional(),
    exitDate: nullableDate.optional(),
    purpose: z.enum(TRIP_PURPOSES).optional(),
    visaDocument: objectId.nullable().optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

// Reminder settings
export const updateReminderSettingSchema = z
  .object({
    offsetsDays: z
      .array(z.number().int('Offsets must be whole days.').min(1, 'Offsets must be at least 1 day.').max(365, 'Offsets must be 365 days or fewer.'))
      .min(1, 'Keep at least one reminder offset.')
      .max(6, 'Use up to 6 reminder offsets.')
      .refine((values) => new Set(values).size === values.length, 'Reminder offsets must be unique.'),
    emailEnabled: z.boolean(),
  })
  .strict();

// Destinations (admin managed)
const destinationItemSchema = z
  .object({
    label: z.string().trim().min(2, 'Item label must be at least 2 characters.').max(150),
    details: z.string().trim().max(500).optional().default(''),
    required: z.boolean().optional().default(true),
  })
  .strict();

export const createDestinationSchema = z
  .object({
    country: z.string().trim().min(2, 'Country is required.').max(80),
    notes: z.string().trim().max(2000).optional().default(''),
    items: z
      .array(destinationItemSchema)
      .min(1, 'Add at least one checklist item.')
      .max(30, 'Use 30 checklist items or fewer.'),
  })
  .strict();

export const updateDestinationSchema = z
  .object({
    country: z.string().trim().min(2, 'Country is required.').max(80).optional(),
    notes: z.string().trim().max(2000).optional(),
    items: z
      .array(destinationItemSchema)
      .min(1, 'Add at least one checklist item.')
      .max(30, 'Use 30 checklist items or fewer.')
      .optional(),
  })
  .strict();

// Support
export const createSupportQuerySchema = z
  .object({
    subject: z.string().trim().min(3, 'Subject must be at least 3 characters.').max(120),
    category: z.enum(SUPPORT_CATEGORIES).optional().default('other'),
    message: z.string().trim().min(5, 'Message must be at least 5 characters.').max(3000),
  })
  .strict();

export const replySupportQuerySchema = z
  .object({
    message: z.string().trim().min(2, 'Reply must be at least 2 characters.').max(3000),
  })
  .strict();

// Admin
export const adminUpdateUserSchema = z
  .object({
    role: z.enum(['traveller', 'admin']).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => data.role !== undefined || data.isActive !== undefined, {
    message: 'Provide role or isActive.',
  });

const optionalQueryString = (max) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(max).optional()
  );

export const adminUsersQuerySchema = z
  .object({
    search: optionalQueryString(100),
    role: z.preprocess((value) => (value === '' ? undefined : value), z.enum(['traveller', 'admin']).optional()),
    status: z.preprocess((value) => (value === '' ? undefined : value), z.enum(['active', 'inactive']).optional()),
  })
  .strict();

export const adminReminderLogsQuerySchema = z
  .object({
    status: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.enum(['pending', 'sent', 'failed', 'skipped']).optional()
    ),
  })
  .strict();

export const adminSupportQuerySchema = z
  .object({
    status: z.preprocess((value) => (value === '' ? undefined : value), z.enum(['open', 'answered']).optional()),
  })
  .strict();
