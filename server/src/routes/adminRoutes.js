import { Router } from 'express';
import {
  compliance,
  overview,
  reminderLogs,
  updateUserStatus,
  users,
} from '../controllers/adminController.js';
import {
  adminCreate,
  adminDelete,
  adminList,
  adminUpdate,
} from '../controllers/destinationController.js';
import { adminList as adminSupportList, adminReply } from '../controllers/supportController.js';
import { adminOnly, authenticate } from '../middleware/auth.js';
import {
  adminReminderLogsQuerySchema,
  adminSupportQuerySchema,
  adminUpdateUserSchema,
  adminUsersQuerySchema,
  createDestinationSchema,
  idParamsSchema,
  replySupportQuerySchema,
  updateDestinationSchema,
} from '../middleware/schemas.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate, adminOnly);

router.get('/overview', overview);

router.get('/users', validate({ query: adminUsersQuerySchema }), users);
router.patch(
  '/users/:id',
  validate({ params: idParamsSchema, body: adminUpdateUserSchema }),
  updateUserStatus
);

router.get('/compliance', compliance);
router.get('/reminders', validate({ query: adminReminderLogsQuerySchema }), reminderLogs);

router
  .route('/destinations')
  .get(adminList)
  .post(validate({ body: createDestinationSchema }), adminCreate);
router
  .route('/destinations/:id')
  .patch(validate({ params: idParamsSchema, body: updateDestinationSchema }), adminUpdate)
  .delete(validate({ params: idParamsSchema }), adminDelete);

router.get('/support', validate({ query: adminSupportQuerySchema }), adminSupportList);
router.patch(
  '/support/:id/reply',
  validate({ params: idParamsSchema, body: replySupportQuerySchema }),
  adminReply
);

export default router;
