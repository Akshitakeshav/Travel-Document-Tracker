import { Router } from 'express';
import { create, listMine } from '../controllers/supportController.js';
import { authenticate } from '../middleware/auth.js';
import { createSupportQuerySchema } from '../middleware/schemas.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router
  .route('/')
  .get(listMine)
  .post(validate({ body: createSupportQuerySchema }), create);

export default router;
