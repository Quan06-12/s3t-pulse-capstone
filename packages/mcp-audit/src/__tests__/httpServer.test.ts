import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../config.js';
import { createHttpMcpServer } from '../http/httpServer.js';
import { MCP_PROTOCOL_VERSION } from '../http/guard.js';
import { connectHttp } from '../review/httpClient.js';

// Real server on 127.0.0.1 + the SDK client over Streamable HTTP (2026-07-28).
const PORT = 18788;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const URL_ = `${ORIGIN}/mcp`;
let server: ReturnType<typeof createHttpMcpServer>;
let scanRoot: string;

beforeAll(async () => {
  scanRoot = await mkdtemp(path.join(os.tmpdir(), 'mcp-http-'));
  await writeFile(path.join(scanRoot, 'app.ts'), "export const url = 'https://example.com';\n");
  server = createHttpMcpServer(loadConfig({ SCAN_ROOT: scanRoot }), { port: PORT, allowedOrigins: [ORIGIN] });
  await server.listen();
});

afterAll(async () => {
  await server.close();
});

const post = (headers: Record<string, string>) =>
  fetch(URL_, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
  });

describe('Streamable HTTP MCP endpoint', () => {
  it('listens on 127.0.0.1 only', () => {
    expect(server.address()).toMatchObject({ address: '127.0.0.1', port: PORT });
  });

  it('403 for a foreign or missing Origin, before the MCP layer runs', async () => {
    const base = { 'mcp-protocol-version': MCP_PROTOCOL_VERSION, 'mcp-method': 'tools/list' };
    expect((await post({ ...base, origin: 'https://evil.example' })).status).toBe(403);
    expect((await post(base)).status).toBe(403);
  });

  it('400 for a missing protocol version, 405 for GET', async () => {
    expect((await post({ origin: ORIGIN, 'mcp-method': 'tools/list' })).status).toBe(400);
    expect((await fetch(URL_, { headers: { origin: ORIGIN } })).status).toBe(405);
  });

  it('serves only the read-only tools to a real MCP client', async () => {
    const client = await connectHttp(URL_, ORIGIN);
    try {
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual(['audit_wcag_route', 'scan_env_secrets']);
      expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);
      const res = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.' } });
      expect(res.isError).not.toBe(true);
      expect(res.structuredContent).toMatchObject({ filesScanned: 1, count: 0 });
      const refused = await client.callTool({ name: 'propose_a11y_patch', arguments: {} }).catch((e: unknown) => e);
      expect(refused instanceof Error || (refused as { isError?: boolean }).isError === true).toBe(true);
    } finally {
      await client.close();
    }
  });
});
