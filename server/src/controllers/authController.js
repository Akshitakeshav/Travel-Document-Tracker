import asyncHandler from '../utils/asyncHandler.js';
import { serializeUser } from '../utils/serializers.js';
import {
  changeUserPassword,
  clearAuthCookie,
  loginUser,
  registerUser,
  setAuthCookie,
  updateUserName,
} from '../services/authService.js';

export const register = asyncHandler(async (req, res) => {
  const user = await registerUser(req.body);
  setAuthCookie(res, user);
  res.status(201).json({ success: true, data: serializeUser(user) });
});

export const login = asyncHandler(async (req, res) => {
  const user = await loginUser(req.body);
  setAuthCookie(res, user);
  res.json({ success: true, data: serializeUser(user) });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  res.json({ success: true, data: { message: 'Signed out.' } });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: serializeUser(req.user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await updateUserName(req.user, req.body.name);
  res.json({ success: true, data: serializeUser(user) });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await changeUserPassword(req.user._id, req.body.currentPassword, req.body.newPassword);
  setAuthCookie(res, user);
  res.json({
    success: true,
    data: {
      message: 'Password updated. Other sessions have been signed out.',
      user: serializeUser(user),
    },
  });
});
