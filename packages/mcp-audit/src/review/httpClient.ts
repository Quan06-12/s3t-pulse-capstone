import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { MCP_PROTOCOL_VERSION } from '../http/guard.js';

// MCP client for the remote endpoint: modern era pinned to 2026-07-28 (no legacy fallback) and an
// explicit Origin header, which the server requires (a CI process is not a browser and sends none).
export async function connectHttp(endpoint: string, origin: string): Promise<Client> {
  const client = new Client({ name: 's3t-pulse-pr-reviewer', version: '1.0.0' }, { versionNegotiation: { mode: { pin: MCP_PROTOCOL_VERSION } } });
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint), { requestInit: { headers: { Origin: origin } } }));
  return client;
}
