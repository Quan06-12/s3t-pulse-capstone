import { afterEach, describe, expect, it, vi } from 'vitest';
import { DossierSchema, fetchDossier } from '../lib/dossierApi';

const sample = {
  slug: 'case-001',
  title: 'Handcam footage',
  summary: 'Timeline from three clips.',
  signatureCount: 0,
  createdAt: '2026-12-23T15:12:14.315Z',
};

function mockFetch(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
}

afterEach(() => vi.unstubAllGlobals());

describe('dossier API client', () => {
  it('accepts the API response shape', () => {
    expect(DossierSchema.safeParse(sample).success).toBe(true);
  });

  it('rejects a negative signature count', () => {
    expect(DossierSchema.safeParse({ ...sample, signatureCount: -1 }).success).toBe(false);
  });

  it('returns the dossier on 200', async () => {
    mockFetch(200, sample);
    await expect(fetchDossier('case-001', new AbortController().signal)).resolves.toEqual(sample);
  });

  it('returns null on 404 instead of throwing', async () => {
    mockFetch(404, { error: 'Dossier not found' });
    await expect(fetchDossier('case-999', new AbortController().signal)).resolves.toBeNull();
  });

  it('still throws on a server error', async () => {
    mockFetch(500, { error: 'Internal error' });
    await expect(fetchDossier('case-001', new AbortController().signal)).rejects.toThrow('Internal error');
  });
});