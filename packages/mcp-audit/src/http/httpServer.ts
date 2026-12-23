import http from 'node:http';
import { createMcpHandler } from '@modelcontextprotocol/server';
import type { DevAgentConfig } from '../config.js';
import { createDevServer } from '../mcpServer.js';
import { checkRequest, type GuardConfig } from './guard.js';

// Bonus A3: stateless Streamable HTTP MCP endpoint (spec 2026-07-28) for the PR reviewer.
//  - POST /mcp only, bound to 127.0.0.1 (never 0.0.0.0), Origin + Host + MCP-Protocol-Version +
//    Mcp-Method checked by checkRequest() BEFORE the SDK sees the request.
//  - Every request gets a fresh, READ-ONLY server instance (no propose_a11y_patch, no session state).
//  - Bodies are capped at 64 KB; logs go to stderr and never include request bodies.

const MAX_BODY = 64 * 1024;

export interface HttpServerOptions {
  port: number;
  allowedOrigins: readonly string[];
}

export function guardConfig(port: number, allowedOrigins: readonly string[]): GuardConfig {
  return { allowedOrigins, allowedHosts: [`127.0.0.1:${port}`, `localhost:${port}`] };
}

function sendJson(res: http.ServerResponse, status: number, message: string) {
  // JSON-RPC shaped error with no id: the request never reached the protocol layer.
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }));
}

async function readBody(req: http.IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export function createHttpMcpServer(config: DevAgentConfig, options: HttpServerOptions) {
  const guard = guardConfig(options.port, options.allowedOrigins);
  const handler = createMcpHandler(() => createDevServer(config, { readOnly: true }), {
    legacy: 'reject', // 2026-07-28 traffic only: no initialize handshake, no sessions
    responseMode: 'json',
    maxRequestBodySize: MAX_BODY,
    logger: { warn: (...a: unknown[]) => console.error('[mcp-http]', ...a) },
  });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const headers: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.headers)) headers[k] = Array.isArray(v) ? v.join(', ') : v;

    const verdict = checkRequest({ method: req.method ?? 'GET', path: url.pathname, headers }, guard);
    if (!verdict.ok) {
      console.error(`[mcp-http] ${verdict.status} ${req.method} ${url.pathname}: ${verdict.message}`);
      sendJson(res, verdict.status, verdict.message);
      return;
    }

    const body = await readBody(req);
    if (!body) {
      sendJson(res, 413, 'Request body too large');
      return;
    }

    try {
      const webHeaders = new Headers();
      for (const [k, v] of Object.entries(headers)) if (v !== undefined) webHeaders.set(k, v);
      const response = await handler.fetch(new Request(`http://${headers['host']}${url.pathname}`, { method: 'POST', headers: webHeaders, body }));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      console.error(`[mcp-http] handler failed: ${e.name}: ${e.message}`);
      if (!res.headersSent) sendJson(res, 500, 'Internal error');
    }
  });

  return {
    listen: () =>
      new Promise<void>((resolve) => {
        server.listen(options.port, '127.0.0.1', () => resolve());
      }),
    close: async () => {
      await handler.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
    address: () => server.address(),
  };
}
