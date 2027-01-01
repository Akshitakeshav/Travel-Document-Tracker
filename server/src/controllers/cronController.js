import asyncHandler from '../utils/asyncHandler.js';
import { processReminders } from '../services/reminderService.js';

export const runReminders = asyncHandler(async (_req, res) => {
  const summary = await processReminders();
  res.json({ success: true, data: summary });
});
