import { Router } from 'express';
import { create, list, remove, update } from '../controllers/tripController.js';
import { authenticate } from '../middleware/auth.js';
import {
  createTripSchema,
  idParamsSchema,
  updateTripSchema,
} from '../middleware/schemas.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router
  .route('/')
  .get(list)
  .post(validate({ body: createTripSchema }), create);

router
  .route('/:id')
  .put(validate({ params: idParamsSchema, body: updateTripSchema }), update)
  .delete(validate({ params: idParamsSchema }), remove);

export default router;
