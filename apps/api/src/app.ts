import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { auditRouter } from './routes/audit.js';
import { coversRouter } from './routes/covers.js';
import { dossiersRouter } from './routes/dossiers.js';
import { matchesRouter } from './routes/matches.js';
import { reactionsRouter } from './routes/reactions.js';
import { reelsRouter } from './routes/reels.js';
import { trackerRouter } from './routes/tracker.js';

// Builds the Express 5 app without listening, so tests can import it. Feature routers
// (dossiers, petitions, reels, media, tracker) are mounted under /api in later milestones.
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // CORS allowlist from env; any other browser origin gets no CORS headers.
  // sentry-trace + baggage: the web app's Sentry tracing links browser spans to API calls.
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || env.CLIENT_ORIGIN.includes(origin)),
      allowedHeaders: ['Content-Type', 'Authorization', 'sentry-trace', 'baggage'],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    }),
  );

  // Behind the host's proxy (Render), so req.ip and req.protocol come from X-Forwarded-*.
  app.set('trust proxy', 1);

  // JSON bodies are small metadata only: media bytes go browser -> Cloudinary, never through here.
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 's3t-pulse-api', time: new Date().toISOString() });
  });

  // Feature routers: must come before notFound, or every request ends in 404.
  app.use('/api/dossiers', dossiersRouter);
  app.use('/api/dossiers', coversRouter);
  app.use('/api/reels', reelsRouter);
  // Track B: Man Dan FC tracker (ported from Lab 6 HW3)
  app.use('/api/tracker', trackerRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/reactions', reactionsRouter);
  app.use('/api/audit', auditRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}