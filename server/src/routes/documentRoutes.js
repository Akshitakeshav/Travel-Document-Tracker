import { Router } from 'express';
import {
  create,
  downloadFile,
  getOne,
  list,
  remove,
  update,
} from '../controllers/documentController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadDocumentFile } from '../middleware/upload.js';
import {
  createDocumentSchema,
  documentListQuerySchema,
  idParamsSchema,
  updateDocumentSchema,
} from '../middleware/schemas.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router
  .route('/')
  .get(validate({ query: documentListQuerySchema }), list)
  .post(uploadDocumentFile, validate({ body: createDocumentSchema }), create);

router.get('/:id/file', validate({ params: idParamsSchema }), downloadFile);

router
  .route('/:id')
  .get(validate({ params: idParamsSchema }), getOne)
  .put(
    uploadDocumentFile,
    validate({ params: idParamsSchema, body: updateDocumentSchema }),
    update
  )
  .delete(validate({ params: idParamsSchema }), remove);

export default router;
