// Route-level validation: run a schema function against req.body.
// The clean result lands on req.data; failures return 400 with details.
import { ValidationError } from '../utils/httpError.js';

export const validate = (schema) => (req, res, next) => {
  try {
    req.data = schema(req.body ?? {});
    next();
  } catch (err) {
    if (err instanceof ValidationError) return next(err);
    return next(new ValidationError([{ field: 'body', message: err?.message || 'Invalid body' }]));
  }
};
