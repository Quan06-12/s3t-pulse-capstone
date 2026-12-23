import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { broadcastSignatureCount } from '../lib/realtime.js';
import { currentUser, verifyFirebaseToken } from '../middleware/auth.js';
import { DossierModel } from '../models/Dossier.js';
import { SignatureModel } from '../models/Signature.js';

// Same rule as the web's DossierIdSchema: lowercase slug, max 64 chars.
const IdSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64);
// Public fields only (no _id, no __v).
const FIELDS = '-_id slug title summary signatureCount coverUrl createdAt';
// The browser makes one UUID per click and reuses it on retries.
const SignBodySchema = z.object({ clientRequestId: z.uuid() });

export const dossiersRouter = Router();

// GET /api/dossiers -> newest 20 dossiers (_id breaks ties when createdAt is equal)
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

// GET /api/dossiers/:id/signature  (Bearer token required) -> { signed } for the current user,
// so the page can show "already signed" on load instead of after a second click.
dossiersRouter.get('/:id/signature', verifyFirebaseToken, async (req, res) => {
  const id = IdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: 'Invalid dossier id' });
    return;
  }
  const { uid } = currentUser(req);
  const signed = Boolean(await SignatureModel.exists({ dossierSlug: id.data, uid }));
  res.json({ signed });
});

// POST /api/dossiers/:id/sign  (Bearer token required)  body: { clientRequestId }
// 201 first signature, 200 already signed (count unchanged), 400 bad id/body, 401 no token, 404 no dossier.
dossiersRouter.post('/:id/sign', verifyFirebaseToken, async (req, res) => {
  const id = IdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: 'Invalid dossier id' });
    return;
  }
  // Throws ZodError on a bad body -> errorHandler answers 400 "Validation failed".
  const { clientRequestId } = SignBodySchema.parse(req.body);
  const { uid } = currentUser(req);
  const slug = id.data;

  if (!(await DossierModel.exists({ slug }))) {
    res.status(404).json({ error: 'Dossier not found' });
    return;
  }

  try {
    // One transaction: the signature row and the counter change together or not at all,
    // so the count can never drift from the number of signatures.
    const signatureCount = await mongoose.connection.transaction(async (session) => {
      await SignatureModel.create([{ dossierSlug: slug, uid, clientRequestId }], { session });
      const updated = await DossierModel.findOneAndUpdate(
        { slug },
        { $inc: { signatureCount: 1 } },
        { session, returnDocument: 'after', projection: { signatureCount: 1 } },
      ).lean();
      return updated?.signatureCount ?? 0;
    });
    // Only after the transaction committed: listeners never see a count that was rolled back.
    broadcastSignatureCount(slug, signatureCount);
    res.status(201).json({ signed: true, alreadySigned: false, signatureCount });
  } catch (err) {
    // E11000 duplicate key: this user (or this exact request) already signed. Not an error for the
    // client: answer with the current count and do not increment again.
    if (isDuplicateKey(err)) {
      const doc = await DossierModel.findOne({ slug }).select('signatureCount').lean();
      res.status(200).json({ signed: true, alreadySigned: true, signatureCount: doc?.signatureCount ?? 0 });
      return;
    }
    throw err;
  }
});

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}