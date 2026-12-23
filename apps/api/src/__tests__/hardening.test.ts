import { describe, expect, it } from 'vitest';
import { sniffImage, verifyRemoteImage } from '../lib/imageSniff.js';
import { SECURITY_HEADER_NAMES } from '../middleware/securityHeaders.js';

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const EXE = [0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0]; // "MZ" Windows executable
const HTML = [...Buffer.from('<html><script>')];

const bytes = (a: number[]) => new Uint8Array(a);
const fakeFetch = (body: number[], status = 206) => (async () => new Response(bytes(body), { status })) as unknown as typeof fetch;
const url = (ext: string) => `https://res.cloudinary.com/demo/image/upload/v1/s3t-pulse/dossiers/case-001/0b6a3c2e-1c1f-4f7e-9c55-2f7f7b6c9a11.${ext}`;

describe('magic-byte sniffing', () => {
  it('recognises JPEG, PNG and WebP by their first bytes', () => {
    expect(sniffImage(bytes(JPEG))).toBe('image/jpeg');
    expect(sniffImage(bytes(PNG))).toBe('image/png');
    expect(sniffImage(bytes(WEBP))).toBe('image/webp');
  });

  it('rejects an executable or HTML whatever it is called', () => {
    expect(sniffImage(bytes(EXE))).toBeNull();
    expect(sniffImage(bytes(HTML))).toBeNull();
    expect(sniffImage(bytes([0xff, 0xd8]))).toBeNull(); // truncated
  });

  it('accepts a stored cover whose bytes match its extension', async () => {
    expect(await verifyRemoteImage(url('jpg'), fakeFetch(JPEG))).toEqual({ ok: true });
    expect(await verifyRemoteImage(url('webp'), fakeFetch(WEBP, 200))).toEqual({ ok: true });
  });

  it('rejects a renamed executable, a mismatched type and an unreadable file', async () => {
    expect(await verifyRemoteImage(url('jpg'), fakeFetch(EXE))).toMatchObject({ ok: false, reason: /not a JPEG/ });
    expect(await verifyRemoteImage(url('png'), fakeFetch(JPEG))).toMatchObject({ ok: false, reason: /image\/jpeg, not image\/png/ });
    expect(await verifyRemoteImage(url('jpg'), fakeFetch(JPEG, 404))).toMatchObject({ ok: false, reason: /HTTP 404/ });
    expect(await verifyRemoteImage(url('gif'), fakeFetch(JPEG))).toMatchObject({ ok: false, reason: /extension/ });
  });
});

describe('security headers', () => {
  it('covers CSP, HSTS and nosniff', () => {
    expect(SECURITY_HEADER_NAMES).toEqual(expect.arrayContaining(['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options']));
  });
});
