import { z } from 'zod';
import { SignedUploadSchema, type SignedUpload } from './cloudinaryUpload';
import { ApiError, getJson, postJson } from './http';
import type { AllowedType } from './uploadGuard';

// Response contract of GET /api/dossiers/:id (apps/api/src/routes/dossiers.ts).
// The page only ever sees data that passed this schema.
export const DossierSchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  signatureCount: z.number().int().min(0),
  coverUrl: z.url().optional(),
  createdAt: z.iso.datetime(),
});

export type Dossier = z.infer<typeof DossierSchema>;

// Resolves to null when the API answers 404, so "not found" is data, not an error string to match.
// Every other failure (network, 5xx, bad body) still rejects and shows the retry screen.
export async function fetchDossier(slug: string, signal: AbortSignal): Promise<Dossier | null> {
  try {
    return await getJson(`/api/dossiers/${encodeURIComponent(slug)}`, DossierSchema, signal);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

// Response of POST /api/dossiers/:id/sign (201 first signature, 200 already signed).
export const SignResultSchema = z.object({
  signed: z.literal(true),
  alreadySigned: z.boolean(),
  signatureCount: z.number().int().min(0),
});

export type SignResult = z.infer<typeof SignResultSchema>;

// clientRequestId is made once per click and reused on retry, so a resent request is not counted twice.
export function signDossier(slug: string, clientRequestId: string, token: string): Promise<SignResult> {
  return postJson(`/api/dossiers/${encodeURIComponent(slug)}/sign`, { clientRequestId }, SignResultSchema, token);
}

// GET /api/dossiers/:id/signature -> has the signed-in user already signed this dossier?
export async function fetchSignedStatus(slug: string, token: string, signal: AbortSignal): Promise<boolean> {
  const res = await getJson(
    `/api/dossiers/${encodeURIComponent(slug)}/signature`,
    z.object({ signed: z.boolean() }),
    signal,
    token,
  );
  return res.signed;
}

// Pusher payload on channel "dossier-<slug>", event "signature-count" (apps/api/src/lib/realtime.ts).
export const SignatureCountEventSchema = z.object({
  slug: z.string(),
  signatureCount: z.number().int().min(0),
});

// Admin only: signed fields for one direct cover upload (403 for everyone else).
export function signCoverUpload(slug: string, file: { type: AllowedType; size: number }, token: string): Promise<SignedUpload> {
  return postJson(
    `/api/dossiers/${encodeURIComponent(slug)}/cover/sign`,
    { mimeType: file.type, size: file.size },
    SignedUploadSchema,
    token,
  );
}

// Admin only: store the uploaded image as the dossier cover. The API checks the URL is ours.
export async function saveCover(slug: string, coverUrl: string, token: string): Promise<string> {
  const res = await postJson(
    `/api/dossiers/${encodeURIComponent(slug)}/cover`,
    { coverUrl },
    z.object({ coverUrl: z.url() }),
    token,
    'PATCH',
  );
  return res.coverUrl;
}