import { Router } from 'express';
import { z } from 'zod';
import { auditTrail } from '../lib/audit.js';
import { requireAdmin, verifyFirebaseToken } from '../middleware/auth.js';

export const auditRouter = Router();

const QuerySchema = z
  .object({
    targetId: z.string().regex(/^[a-z0-9-]{1,64}$/i, 'targetId must be a match id or dossier slug'),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

// GET /api/audit?targetId=<match id | dossier slug>&limit=20 - compliance view of one target's
// history, newest first. Admin only: 401 without a token, 403 without the admin role.
auditRouter.get('/', verifyFirebaseToken, requireAdmin, async (req, res) => {
  const { targetId, limit } = QuerySchema.parse(req.query);
  res.json(await auditTrail(targetId, limit));
});
