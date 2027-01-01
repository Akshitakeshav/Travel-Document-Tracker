import asyncHandler from '../utils/asyncHandler.js';
import { getDashboardData } from '../services/dashboardService.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await getDashboardData(req.user);
  res.json({ success: true, data });
});
