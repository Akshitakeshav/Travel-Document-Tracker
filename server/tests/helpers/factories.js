import bcrypt from 'bcrypt';
import { ReminderSetting, User, Document } from './models.js';
import { encryptText } from '../../src/services/encryptionService.js';

let counter = 0;

export function uniqueEmail(prefix = 'user') {
  counter += 1;
  return `${prefix}${counter}@test.local`;
}

export async function createUser({
  name = 'Test Traveller',
  email = uniqueEmail('traveller'),
  password = 'StrongPass123',
  role = 'traveller',
  isActive = true,
  withSettings = true,
  offsetsDays = [90, 60, 30],
  emailEnabled = true,
} = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await User.create({ name, email, passwordHash, role, isActive });
  if (withSettings && role === 'traveller') {
    await ReminderSetting.create({ user: user._id, offsetsDays, emailEnabled });
  }
  return { user, password };
}

export async function createDocumentFor(userId, overrides = {}) {
  const number = overrides.documentNumber || 'P1234567';
  const document = await Document.create({
    user: userId,
    type: 'passport',
    title: 'Test Passport',
    documentNumberEncrypted: encryptText(number),
    documentNumberLast4: number.slice(-4).toUpperCase(),
    country: 'India',
    issueDate: new Date('2020-01-01T00:00:00.000Z'),
    expiryDate: new Date('2030-01-01T00:00:00.000Z'),
    ...overrides,
  });
  return document;
}

export { ReminderSetting, User, Document };
