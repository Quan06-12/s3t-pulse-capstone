import { z } from 'zod';
import { ApiError, getJson } from './http';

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