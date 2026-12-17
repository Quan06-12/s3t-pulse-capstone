import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { matchSequence, SEQUENCE_TIMEOUT_MS } from '../lib/hotkeys';
import { ApiError, readJson } from '../lib/http';

const routes = { h: '/', r: '/reels', t: '/tracker' };

describe('go-to hotkeys', () => {
  it('maps g + key to a route within the timeout', () => {
    expect(matchSequence({ key: 'g', time: 0 }, { key: 'r', time: 300 }, routes)).toBe('/reels');
    expect(matchSequence({ key: 'g', time: 0 }, { key: 'T', time: 300 }, routes)).toBe('/tracker');
  });

  it('ignores a slow second key, an unknown key and a sequence without g', () => {
    expect(matchSequence({ key: 'g', time: 0 }, { key: 'r', time: SEQUENCE_TIMEOUT_MS + 1 }, routes)).toBeNull();
    expect(matchSequence({ key: 'g', time: 0 }, { key: 'x', time: 100 }, routes)).toBeNull();
    expect(matchSequence({ key: 'a', time: 0 }, { key: 'r', time: 100 }, routes)).toBeNull();
    expect(matchSequence(null, { key: 'r', time: 100 }, routes)).toBeNull();
  });
});

describe('readJson', () => {
  const Schema = z.object({ ok: z.boolean() });
  const res = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it('returns validated data', async () => {
    await expect(readJson(res({ ok: true }), Schema)).resolves.toEqual({ ok: true });
  });

  it('throws ApiError with the server message for an error status', async () => {
    const err = await readJson(res({ error: 'Only admins can do this' }, 403), Schema).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 403, message: 'Only admins can do this' });
  });

  it('rejects a 200 body that does not match the schema', async () => {
    await expect(readJson(res({ ok: 'yes' }), Schema)).rejects.toThrow('Unexpected response from the server');
  });
});
