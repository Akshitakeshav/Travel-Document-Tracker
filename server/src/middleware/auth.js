import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[env.cookieName];
  if (!token) throw new ApiError(401, 'Please sign in to continue.');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Your session is invalid or has expired. Please sign in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'This account is not available. Please sign in again.');
  }
  if ((user.tokenVersion || 0) !== (payload.tv || 0)) {
    throw new ApiError(401, 'Your session has ended. Please sign in again.');
  }

  const now = new Date();
  const staleBefore = new Date(now.getTime() - 60_000);
  if (!user.lastSeenAt || user.lastSeenAt < staleBefore) {
    await User.updateOne({ _id: user._id }, { $set: { lastSeenAt: now } }, { timestamps: false });
    user.lastSeenAt = now;
  }

  req.user = user;
  next();
});

export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new ApiError(401, 'Please sign in to continue.'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to access this area.'));
    }
    return next();
  };
}

export const adminOnly = authorize('admin');
