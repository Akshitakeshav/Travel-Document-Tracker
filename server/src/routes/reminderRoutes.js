import { Router } from 'express';
import { getLogs, getSettings, updateSettings } from '../controllers/reminderController.js';
import { authenticate } from '../middleware/auth.js';
import { updateReminderSettingSchema } from '../middleware/schemas.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router
  .route('/settings')
  .get(getSettings)
  .put(validate({ body: updateReminderSettingSchema }), updateSettings);

router.get('/logs', getLogs);

export default router;
