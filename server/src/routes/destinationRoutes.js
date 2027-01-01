import { Router } from 'express';
import {
  downloadChecklist,
  getOne,
  list,
} from '../controllers/destinationController.js';
import { authenticate } from '../middleware/auth.js';
import { idParamsSchema } from '../middleware/schemas.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', list);
router.get('/:id', validate({ params: idParamsSchema }), getOne);
router.get('/:id/checklist.pdf', validate({ params: idParamsSchema }), downloadChecklist);

export default router;
