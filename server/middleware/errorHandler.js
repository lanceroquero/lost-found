import { ValidationError } from '../../src/js/logic.js';
import { HttpError } from '../errors.js';

// Express treats a function with four arguments as the error handler, so `next` must stay.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (error, req, res, next) => {
  if (error instanceof ValidationError) {
    return res.status(400).json({ error: error.message, ...(error.field && { field: error.field }) });
  }
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request body is not valid JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'The request body is too large.' });

  console.error(error);
  return res.status(500).json({ error: 'Something went wrong on the server.' });
};
