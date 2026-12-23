import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { reportServerError } from '../lib/monitoring.js';

// Throw this from a handler for an expected failure with a specific status code.
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

// Unknown routes get JSON, not Express's default HTML page.
export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
};

// Express 5 forwards rejected promises from async handlers here automatically,
// so routes need no try/catch boilerplate (slide 12).
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: err.message });
    return;
  }

  // body-parser errors carry a status: 400 malformed JSON, 413 body over the JSON limit.
  const status = typeof err?.status === 'number' ? err.status : 500;
  if (status < 500) {
    res.status(status).json({ error: err.type === 'entity.too.large' ? 'Request body too large' : 'Bad request' });
    return;
  }

  console.error('[error]', err instanceof Error ? `${err.name}: ${err.message}` : 'non-Error thrown');
  reportServerError(err, `${req.method} ${req.route?.path ?? req.path}`);
  res.status(500).json({ error: 'Internal Server Error' });
};