import { Router } from 'express';
import {
  changePassword,
  login,
  logout,
  me,
  register,
  updateProfile,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../middleware/schemas.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/logout', logout);
router.get('/me', authenticate, me);
router.patch('/profile', authenticate, validate({ body: updateProfileSchema }), updateProfile);
router.patch('/password', authenticate, validate({ body: changePasswordSchema }), changePassword);

export default router;
