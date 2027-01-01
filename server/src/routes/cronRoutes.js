import { Router } from 'express';
import { runReminders } from '../controllers/cronController.js';
import { verifyCronSecret } from '../middleware/cronAuth.js';

const router = Router();

// Protected by x-cron-secret. Intended for an external scheduler.
router.post('/reminders', verifyCronSecret, runReminders);

export default router;
