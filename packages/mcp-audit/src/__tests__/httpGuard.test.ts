import { describe, expect, it } from 'vitest';
import { checkRequest, MCP_PROTOCOL_VERSION } from '../http/guard.js';

const config = { allowedOrigins: ['http://127.0.0.1:8787'], allowedHosts: ['127.0.0.1:8787', 'localhost:8787'] };
const good = {
  method: 'POST',
  path: '/mcp',
  headers: {
    origin: 'http://127.0.0.1:8787',
    host: '127.0.0.1:8787',
    'mcp-protocol-version': MCP_PROTOCOL_VERSION,
    'mcp-method': 'tools/call',
    'content-type': 'application/json',
  } as Record<string, string | undefined>,
};
const withHeaders = (h: Record<string, string | undefined>) => ({ ...good, headers: { ...good.headers, ...h } });

describe('remote MCP request guard', () => {
  it('lets a well-formed request through', () => {
    expect(checkRequest(good, config)).toEqual({ ok: true });
  });

  it.each([
    ['a foreign origin', { origin: 'https://evil.example' }],
    ['a missing origin', { origin: undefined }],
    ['the opaque null origin', { origin: 'null' }],
    ['a rebinding Host name', { host: 'attacker.example:8787' }],
  ])('403 for %s', (_name, h) => {
    expect(checkRequest(withHeaders(h), config)).toMatchObject({ ok: false, status: 403 });
  });

  it('400 without MCP-Protocol-Version or with a 2025 version', () => {
    expect(checkRequest(withHeaders({ 'mcp-protocol-version': undefined }), config)).toMatchObject({ status: 400 });
    expect(checkRequest(withHeaders({ 'mcp-protocol-version': '2025-11-25' }), config)).toMatchObject({ status: 400 });
  });

  it('checks the Mcp-Method header', () => {
    expect(checkRequest(withHeaders({ 'mcp-method': undefined }), config)).toMatchObject({ status: 400 });
    expect(checkRequest(withHeaders({ 'mcp-method': 'subscriptions/listen' }), config)).toMatchObject({ status: 403 });
  });

  it('is stateless: GET and DELETE are 405, other paths 404, non-JSON 415', () => {
    expect(checkRequest({ ...good, method: 'GET' }, config)).toMatchObject({ status: 405 });
    expect(checkRequest({ ...good, method: 'DELETE' }, config)).toMatchObject({ status: 405 });
    expect(checkRequest({ ...good, path: '/admin' }, config)).toMatchObject({ status: 404 });
    expect(checkRequest(withHeaders({ 'content-type': 'text/plain' }), config)).toMatchObject({ status: 415 });
  });
});
