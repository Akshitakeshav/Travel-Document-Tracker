import asyncHandler from '../utils/asyncHandler.js';
import {
  getComplianceReport,
  getOverview,
  listReminderLogs,
  listUsers,
  updateUser,
} from '../services/adminService.js';

export const overview = asyncHandler(async (_req, res) => {
  const data = await getOverview();
  res.json({ success: true, data });
});

export const users = asyncHandler(async (req, res) => {
  const data = await listUsers(req.query);
  res.json({ success: true, data });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await updateUser({
    adminId: req.user._id,
    targetId: req.params.id,
    data: req.body,
  });
  res.json({ success: true, data: user });
});

export const compliance = asyncHandler(async (_req, res) => {
  const data = await getComplianceReport();
  res.json({ success: true, data });
});

export const reminderLogs = asyncHandler(async (req, res) => {
  const data = await listReminderLogs({ status: req.query.status });
  res.json({ success: true, data });
});
