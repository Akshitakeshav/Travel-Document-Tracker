import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

function limitHandler(_req, res) {
  res.status(429).json({
    success: false,
    message: 'Too many requests. Please wait a few minutes and try again.',
  });
}

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 900,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: limitHandler,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: limitHandler,
});
