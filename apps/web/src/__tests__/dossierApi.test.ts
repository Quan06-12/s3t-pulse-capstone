import { afterEach, describe, expect, it, vi } from 'vitest';
import { DossierSchema, SignatureCountEventSchema, fetchDossier, fetchSignedStatus, signDossier } from '../lib/dossierApi';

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

describe('signDossier', () => {
  const id = '6f1c2d3e-4a5b-4c6d-8e7f-001122334455';

  it('sends the request id and the bearer token', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ signed: true, alreadySigned: false, signatureCount: 1 }), { status: 201 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(signDossier('case-001', id, 'tok')).resolves.toEqual({ signed: true, alreadySigned: false, signatureCount: 1 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/dossiers\/case-001\/sign$/);
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
    expect(JSON.parse(String(init.body))).toEqual({ clientRequestId: id });
  });

  it('accepts an already-signed answer', async () => {
    mockFetch(200, { signed: true, alreadySigned: true, signatureCount: 1 });
    await expect(signDossier('case-001', id, 'tok')).resolves.toMatchObject({ alreadySigned: true });
  });

  it('surfaces 401 as an error', async () => {
    mockFetch(401, { error: 'Invalid or expired token' });
    await expect(signDossier('case-001', id, 'bad')).rejects.toThrow('Invalid or expired token');
  });
});

describe('signed status and live events', () => {
  it('reads the signed flag with the bearer token', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ signed: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchSignedStatus('case-001', 'tok', new AbortController().signal)).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/dossiers\/case-001\/signature$/);
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
  });

  it('accepts a valid Pusher payload and rejects a malformed one', () => {
    expect(SignatureCountEventSchema.safeParse({ slug: 'case-001', signatureCount: 2 }).success).toBe(true);
    expect(SignatureCountEventSchema.safeParse({ slug: 'case-001', signatureCount: '2' }).success).toBe(false);
  });
});