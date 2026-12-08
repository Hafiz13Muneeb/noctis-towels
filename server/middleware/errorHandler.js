// Centralized error handling: JSON envelope { ok, error, details }.
import { env } from '../config/env.js';
import { HttpError, ValidationError } from '../utils/httpError.js';

/** 404 for unknown API routes / pages. */
export function notFound(req, res) {
  res.status(404).json({ ok: false, error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars -- 4-arg signature required by Express
export function errorHandler(err, req, res, next) {
  if (err instanceof ValidationError) {
    return res.status(400).json({
      ok: false,
      error: err.message,
      details: err.details,
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({ ok: false, error: err.message });
  }

  // Malformed JSON body (express.json) → 400, not 500
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({ ok: false, error: 'Malformed JSON body.' });
  }

  // Multer payload errors
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ ok: false, error: 'Image exceeds the 5 MB limit.' });
  }
  if (err?.name === 'MulterError') {
    return res.status(400).json({ ok: false, error: `Upload error: ${err.message}` });
  }

  // Prisma known errors → safe messages
  if (err?.code === 'P2025') {
    return res.status(404).json({ ok: false, error: 'Record not found.' });
  }
  if (err?.code?.startsWith?.('P')) {
    return res.status(500).json({ ok: false, error: 'Database error.' });
  }

  console.error('[errorHandler]', err);
  const status = err?.status || 500;
  return res.status(status).json({
    ok: false,
    error: env.isProd ? 'Internal server error' : err?.message || 'Internal server error',
  });
}
