import { ZodError } from 'zod';
import ApiError from '../utils/ApiError.js';

/**
 * Validate request parts with Zod. Parsed and cleaned values replace the
 * original request values, so controllers only see known fields.
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    try {
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) req.query = schemas.query.parse(req.query);
      if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        }));
        next(new ApiError(422, 'Validation failed. Check the highlighted fields and try again.', details));
        return;
      }
      next(error);
    }
  };
}

export default validate;
