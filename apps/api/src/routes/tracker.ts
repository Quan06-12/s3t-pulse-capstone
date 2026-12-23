import { Router } from 'express';
import { loadTrackerSummary } from '../lib/tracker.js';

export const trackerRouter = Router();

// GET /api/tracker - streak, table, 2nd-from-bottom gap and recent results in one payload.
trackerRouter.get('/', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await loadTrackerSummary());
});
