import NotificationLog from '../models/NotificationLog.js';
import ReminderSetting from '../models/ReminderSetting.js';
import asyncHandler from '../utils/asyncHandler.js';
import { serializeNotification } from '../utils/serializers.js';

function serializeSetting(setting) {
  return {
    id: String(setting._id),
    offsetsDays: [...setting.offsetsDays].sort((a, b) => b - a),
    emailEnabled: setting.emailEnabled,
    updatedAt: setting.updatedAt,
  };
}

async function getOrCreateSetting(userId) {
  return ReminderSetting.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, offsetsDays: [90, 60, 30], emailEnabled: true } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
}

export const getSettings = asyncHandler(async (req, res) => {
  const setting = await getOrCreateSetting(req.user._id);
  res.json({ success: true, data: serializeSetting(setting) });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const offsetsDays = [...new Set(req.body.offsetsDays)].sort((a, b) => b - a);
  const setting = await ReminderSetting.findOneAndUpdate(
    { user: req.user._id },
    {
      $set: { offsetsDays, emailEnabled: req.body.emailEnabled },
      $setOnInsert: { user: req.user._id },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ success: true, data: serializeSetting(setting) });
});

export const getLogs = asyncHandler(async (req, res) => {
  const logs = await NotificationLog.find({ user: req.user._id })
    .populate('document', 'title type')
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ success: true, data: logs.map(serializeNotification) });
});
