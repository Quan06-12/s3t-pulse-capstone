import { Router } from 'express';
import { z } from 'zod';
import { DossierModel } from '../models/Dossier.js';

// Same rule as the web's DossierIdSchema: lowercase slug, max 64 chars.
const IdSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64);
// Public fields only (no _id, no __v).
const FIELDS = '-_id slug title summary signatureCount coverUrl createdAt';

export const dossiersRouter = Router();

// GET /api/dossiers -> newest 20 dossiers
dossiersRouter.get('/', async (_req, res) => {
    const items = await DossierModel.find().sort({ createdAt: -1, _id: -1 }).limit(20).select(FIELDS).lean();
  res.json({ items });
});

// GET /api/dossiers/:id -> one dossier by slug; 400 for a malformed id, 404 when it does not exist
dossiersRouter.get('/:id', async (req, res) => {
  const parsed = IdSchema.safeParse(req.params.id);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid dossier id' });
    return;
  }

  const doc = await DossierModel.findOne({ slug: parsed.data }).select(FIELDS).lean();
  if (!doc) {
    res.status(404).json({ error: 'Dossier not found' });
    return;
  }

  res.json(doc);
});