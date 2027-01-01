import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ReminderSetting from '../models/ReminderSetting.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { authCookieOptions, clearCookieOptions } from '../utils/cookies.js';

export async function hashPassword(password) {
  return bcrypt.hash(password, env.bcryptRounds);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, tv: user.tokenVersion || 0 },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function setAuthCookie(res, user) {
  const token = signAuthToken(user);
  const decoded = jwt.decode(token);
  const maxAge = decoded?.exp ? Math.max(0, decoded.exp * 1000 - Date.now()) : undefined;
  res.cookie(env.cookieName, token, {
    ...authCookieOptions(),
    ...(maxAge !== undefined ? { maxAge } : {}),
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.cookieName, clearCookieOptions());
}

export async function registerUser({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'An account with this email already exists.');

  const passwordHash = await hashPassword(password);
  const now = new Date();
  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      role: 'traveller',
      isActive: true,
      lastLoginAt: now,
      lastSeenAt: now,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'An account with this email already exists.');
    }
    throw error;
  }

  try {
    await ReminderSetting.create({ user: user._id });
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  return user;
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !matches || !user.isActive) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const now = new Date();
  user.lastLoginAt = now;
  user.lastSeenAt = now;
  await user.save();
  return user;
}

export async function updateUserName(user, name) {
  user.name = name;
  await user.save();
  return user;
}

export async function changeUserPassword(userId, currentPassword, newPassword) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new ApiError(404, 'Account not found.');

  const matches = await verifyPassword(currentPassword, user.passwordHash);
  if (!matches) throw new ApiError(400, 'Current password is incorrect.');

  const same = await verifyPassword(newPassword, user.passwordHash);
  if (same) throw new ApiError(400, 'New password must be different from the current password.');

  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  return user;
}
