import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

// HTTP contract tests on the real Express app (no database): every case here is answered by
// validation, auth or routing BEFORE any MongoDB, Firebase or Cloudinary call, so a wrong
// middleware order or a missing guard fails the test instead of reaching the database.
let server: Server;
let base: string;

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

describe('public routes', () => {
  it('GET /api/health -> 200 with the service name', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, service: 's3t-pulse-api' });
  });

  it('unknown route -> JSON 404, not an HTML page', async () => {
    const res = await fetch(`${base}/api/nope`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'No route for GET /api/nope' });
  });

  it('GET /api/dossiers/:id with a malformed id -> 400 before any query', async () => {
    const res = await fetch(`${base}/api/dossiers/Bad_ID`);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Invalid dossier id' });
  });

  it('GET /api/reels with an unknown stage -> 400 with the Zod issue', async () => {
    const res = await fetch(`${base}/api/reels?stage=Final`);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string; issues: Array<{ path: string }> };
    expect(body.error).toBe('Validation failed');
    expect(body.issues[0]?.path).toBe('stage');
  });
});

describe('every write needs a Firebase bearer token (401)', () => {
  const id = '6f1c2d3e-4a5b-4c6d-8e7f-001122334455';
  it.each([
    ['POST /api/dossiers/case-001/sign', '/api/dossiers/case-001/sign', { clientRequestId: id }],
    ['POST /api/dossiers/case-001/cover/sign', '/api/dossiers/case-001/cover/sign', { mimeType: 'image/png', size: 10 }],
    ['POST /api/matches', '/api/matches', {}],
    ['POST /api/reactions', '/api/reactions', {}],
  ])('%s without a token', async (_name, path, body) => {
    const res = await post(path, body);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Missing bearer token' });
  });

  it('GET /api/dossiers/case-001/signature without a token', async () => {
    const res = await fetch(`${base}/api/dossiers/case-001/signature`);
    expect(res.status).toBe(401);
  });

  it('a non-Bearer Authorization header is treated as missing', async () => {
    const res = await post('/api/matches', {}, { Authorization: 'Basic abc' });
    expect(res.status).toBe(401);
  });
});

describe('body limits and CORS', () => {
  it('a JSON body over 20 kB -> 413', async () => {
    const res = await post('/api/reactions', { text: 'x'.repeat(25_000) });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: 'Request body too large' });
  });

  it('malformed JSON -> 400, not a crash', async () => {
    const res = await fetch(`${base}/api/reactions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
    expect(res.status).toBe(400);
  });

  it('allowlisted origin gets CORS headers, others do not', async () => {
    const ok = await fetch(`${base}/api/health`, { headers: { Origin: 'http://localhost:5173' } });
    expect(ok.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    const other = await fetch(`${base}/api/health`, { headers: { Origin: 'https://evil.example' } });
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('sends strict security headers on every response, including errors (Bonus A4)', async () => {
    for (const path of ['/api/health', '/api/nope']) {
      const res = await fetch(`${base}${path}`);
      expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
      expect(res.headers.get('strict-transport-security')).toBe('max-age=63072000; includeSubDomains; preload');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('x-powered-by')).toBeNull();
    }
  });
});
