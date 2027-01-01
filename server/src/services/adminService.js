import { DOCUMENT_TYPES } from '../models/Document.js';
import Document from '../models/Document.js';
import NotificationLog from '../models/NotificationLog.js';
import SupportQuery from '../models/SupportQuery.js';
import Trip from '../models/Trip.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { MS_PER_DAY } from '../utils/dates.js';
import { serializeNotification, serializeUser } from '../utils/serializers.js';
import { getExpiryInfo } from './expiryService.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

export function isUserOnline(user, now = new Date()) {
  if (!user?.lastSeenAt) return false;
  const seenAt = new Date(user.lastSeenAt).getTime();
  if (!Number.isFinite(seenAt)) return false;
  return now.getTime() - seenAt <= ONLINE_WINDOW_MS;
}

export async function getOverview(now = new Date()) {
  const thirtyDaysAgo = new Date(now.getTime() - 30 * MS_PER_DAY);
  const oneDayAgo = new Date(now.getTime() - MS_PER_DAY);

  const [users, documents, totalTrips, destinationValues, queries, reminderGroups, newUsersLast30, remindersSentLast30] =
    await Promise.all([
      User.find({}).select('role isActive lastLoginAt lastSeenAt').lean(),
      Document.find({}).select('type expiryDate').lean(),
      Trip.countDocuments({}),
      Trip.distinct('destinationCountry'),
      SupportQuery.find({}).select('status').lean(),
      NotificationLog.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      NotificationLog.countDocuments({ status: 'sent', sentAt: { $gte: thirtyDaysAgo } }),
    ]);

  const usersByRole = { traveller: 0, admin: 0 };
  let activeUsers = 0;
  let onlineUsers = 0;
  let loggedInLast24h = 0;
  users.forEach((user) => {
    if (usersByRole[user.role] !== undefined) usersByRole[user.role] += 1;
    if (!user.isActive) return;
    activeUsers += 1;
    if (isUserOnline(user, now)) onlineUsers += 1;
    if (user.lastLoginAt && new Date(user.lastLoginAt) >= oneDayAgo) loggedInLast24h += 1;
  });

  const documentsByType = Object.fromEntries(DOCUMENT_TYPES.map((type) => [type, 0]));
  const documentsByStatus = { valid: 0, expiring_soon: 0, expired: 0 };
  documents.forEach((document) => {
    if (documentsByType[document.type] !== undefined) documentsByType[document.type] += 1;
    const { status } = getExpiryInfo(document.expiryDate, now);
    documentsByStatus[status] += 1;
  });

  const remindersByStatus = { pending: 0, sent: 0, failed: 0, skipped: 0 };
  reminderGroups.forEach((group) => {
    if (remindersByStatus[group._id] !== undefined) remindersByStatus[group._id] = group.count;
  });

  const supportByStatus = { open: 0, answered: 0 };
  queries.forEach((query) => {
    if (supportByStatus[query.status] !== undefined) supportByStatus[query.status] += 1;
  });

  const uniqueDestinations = new Set(
    destinationValues.map((value) => String(value || '').trim().toLowerCase()).filter(Boolean)
  );

  return {
    stats: {
      totalUsers: users.length,
      activeUsers,
      onlineUsers,
      loggedInLast24h,
      totalDocuments: documents.length,
      totalTrips,
      uniqueDestinations: uniqueDestinations.size,
      openQueries: supportByStatus.open,
      newUsersLast30,
      remindersSentLast30,
    },
    usersByRole,
    documentsByType,
    documentsByStatus,
    remindersByStatus,
    supportByStatus,
    generatedAt: now.toISOString(),
  };
}

export async function listUsers({ search, role, status } = {}) {
  const query = {};
  if (role) query.role = role;
  if (status === 'active') query.isActive = true;
  if (status === 'inactive') query.isActive = false;
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ name: regex }, { email: regex }];
  }

  const users = await User.find(query).sort({ createdAt: -1 });
  const ids = users.map((user) => user._id);

  const [documentCounts, tripCounts] = await Promise.all([
    Document.aggregate([
      { $match: { user: { $in: ids } } },
      { $group: { _id: '$user', count: { $sum: 1 } } },
    ]),
    Trip.aggregate([
      { $match: { user: { $in: ids } } },
      { $group: { _id: '$user', count: { $sum: 1 } } },
    ]),
  ]);

  const docMap = new Map(documentCounts.map((item) => [String(item._id), item.count]));
  const tripMap = new Map(tripCounts.map((item) => [String(item._id), item.count]));
  const now = new Date();

  return users.map((user) => ({
    ...serializeUser(user),
    isOnline: user.isActive && isUserOnline(user, now),
    documentCount: docMap.get(String(user._id)) || 0,
    tripCount: tripMap.get(String(user._id)) || 0,
  }));
}

export async function updateUser({ adminId, targetId, data }) {
  const user = await User.findById(targetId);
  if (!user) throw new ApiError(404, 'User not found.');

  const isSelf = String(user._id) === String(adminId);
  if (isSelf) {
    if (data.role !== undefined && data.role !== 'admin') {
      throw new ApiError(400, 'You cannot remove your own admin role.');
    }
    if (data.isActive === false) {
      throw new ApiError(400, 'You cannot deactivate your own account.');
    }
  }

  if (data.role !== undefined) user.role = data.role;
  if (data.isActive !== undefined) user.isActive = data.isActive;
  await user.save();
  return serializeUser(user);
}

export async function getComplianceReport(now = new Date()) {
  const travellers = await User.find({ role: 'traveller' })
    .select('name email isActive createdAt')
    .sort({ name: 1 });

  const documents = await Document.find({ user: { $in: travellers.map((user) => user._id) } })
    .select('user expiryDate')
    .lean();

  const counts = new Map();
  documents.forEach((document) => {
    const key = String(document.user);
    const row = counts.get(key) || { total: 0, valid: 0, expiringSoon: 0, expired: 0 };
    const { status } = getExpiryInfo(document.expiryDate, now);
    row.total += 1;
    if (status === 'valid') row.valid += 1;
    else if (status === 'expiring_soon') row.expiringSoon += 1;
    else row.expired += 1;
    counts.set(key, row);
  });

  const rows = travellers.map((user) => {
    const row = counts.get(String(user._id)) || { total: 0, valid: 0, expiringSoon: 0, expired: 0 };
    return {
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
      ...row,
      complianceRate: row.total > 0 ? Math.round((row.valid / row.total) * 100) : null,
    };
  });

  const totals = rows.reduce(
    (accumulator, row) => ({
      travellers: accumulator.travellers + 1,
      documents: accumulator.documents + row.total,
      valid: accumulator.valid + row.valid,
      expiringSoon: accumulator.expiringSoon + row.expiringSoon,
      expired: accumulator.expired + row.expired,
    }),
    { travellers: 0, documents: 0, valid: 0, expiringSoon: 0, expired: 0 }
  );

  return {
    generatedAt: now.toISOString(),
    totals: {
      ...totals,
      overallRate: totals.documents > 0 ? Math.round((totals.valid / totals.documents) * 100) : null,
    },
    rows,
  };
}

export async function listReminderLogs({ status } = {}) {
  const query = {};
  if (status) query.status = status;

  const [logs, groups] = await Promise.all([
    NotificationLog.find(query)
      .populate([
        { path: 'user', select: 'name email' },
        { path: 'document', select: 'title type' },
      ])
      .sort({ createdAt: -1 })
      .limit(100),
    NotificationLog.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const summary = { pending: 0, sent: 0, failed: 0, skipped: 0 };
  groups.forEach((group) => {
    if (summary[group._id] !== undefined) summary[group._id] = group.count;
  });

  return { summary, logs: logs.map(serializeNotification) };
}
