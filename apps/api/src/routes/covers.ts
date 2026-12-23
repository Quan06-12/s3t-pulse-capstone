import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  ALLOWED_MIME,
  cloudinary,
  coverFolder,
  FORMAT_BY_MIME,
  isOwnedCoverUrl,
  MAX_UPLOAD_BYTES,
  SIGNATURE_TTL_SECONDS,
} from '../lib/cloudinary.js';
import { recordAudit } from '../lib/audit.js';
import { verifyRemoteImage } from '../lib/imageSniff.js';
import { currentUser, requireAdmin, verifyFirebaseToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { DossierModel } from '../models/Dossier.js';

const IdSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64);

// POST .../cover/sign body: only metadata, never the file itself.
const SignCoverSchema = z.object({
  mimeType: z.enum(ALLOWED_MIME, { error: 'Only image/jpeg, image/png or image/webp' }),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES, { error: 'File must be 5 MB or smaller' }),
});

const SaveCoverSchema = z.object({ coverUrl: z.url() });

// Mounted at /api/dossiers. Both routes: Firebase token (401) -> admin uid (403) -> body (400).
export const coversRouter = Router();
coversRouter.use('/:id/cover', verifyFirebaseToken, requireAdmin);

async function existingSlug(raw: string | undefined): Promise<string> {
  const id = IdSchema.safeParse(raw);
  if (!id.success) throw new HttpError(400, 'Invalid dossier id');
  if (!(await DossierModel.exists({ slug: id.data }))) throw new HttpError(404, 'Dossier not found');
  return id.data;
}

// POST /api/dossiers/:id/cover/sign -> signed fields for ONE direct browser -> Cloudinary upload.
// Every signed field is covered by the signature: changing the folder, name or format in the
// browser makes Cloudinary reject the upload ("Invalid Signature").
coversRouter.post('/:id/cover/sign', async (req, res) => {
  const slug = await existingSlug(req.params.id);
  const { mimeType } = SignCoverSchema.parse(req.body);

  const timestamp = Math.round(Date.now() / 1000);
  const params = {
    timestamp,
    folder: coverFolder(slug),
    public_id: randomUUID(), // one-time name: a replayed signature cannot add more files
    overwrite: false,
    allowed_formats: FORMAT_BY_MIME[mimeType],
  };
  const signature = cloudinary.utils.api_sign_request(params, env.CLOUDINARY_API_SECRET);

  res.json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    fields: { ...params, api_key: env.CLOUDINARY_API_KEY, signature },
    expiresAt: new Date((timestamp + SIGNATURE_TTL_SECONDS) * 1000).toISOString(),
  });
});

// PATCH /api/dossiers/:id/cover body { coverUrl } -> saves the uploaded image as the cover.
// Only URLs from our cloud, inside this dossier's folder, are accepted (no hotlinking or swapping).
coversRouter.patch('/:id/cover', async (req, res) => {
  const slug = await existingSlug(req.params.id);
  const { coverUrl } = SaveCoverSchema.parse(req.body);
  if (!isOwnedCoverUrl(coverUrl, slug)) throw new HttpError(400, 'Cover must be an image uploaded for this dossier');
  // Magic bytes of the stored file must match its extension (Bonus A4), before the URL is saved.
  const sniff = await verifyRemoteImage(coverUrl);
  if (!sniff.ok) throw new HttpError(400, `Cover rejected: ${sniff.reason}`);

  const doc = await DossierModel.findOneAndUpdate(
    { slug },
    { $set: { coverUrl } },
    { returnDocument: 'after', projection: '-_id slug coverUrl' },
  ).lean();
  await recordAudit({ actorId: currentUser(req).uid, action: 'DOSSIER_COVER_UPDATED', targetType: 'dossier', targetId: slug, details: { coverUrl } });
  res.json(doc);
});