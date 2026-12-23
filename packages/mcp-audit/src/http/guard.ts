// Request guard for the remote MCP endpoint (Bonus A3, slide 38 step 1 + guardrail 02). Pure, so every
// rule is unit-tested. Stricter than the SDK default, which lets a request WITHOUT an Origin through:
// here only pre-approved origins pass, because the endpoint has no other authentication.

export interface GuardRequest {
  method: string;
  path: string;
  headers: Record<string, string | undefined>; // lower-case header names
}

export interface GuardConfig {
  /** Exact origins (scheme://host:port) allowed to call the endpoint. */
  allowedOrigins: readonly string[];
  /** Host header values (host:port) the listener answers to: blocks DNS rebinding through another name. */
  allowedHosts: readonly string[];
}

export type GuardResult = { ok: true } | { ok: false; status: number; message: string };

/** Methods the read-only endpoint serves; anything else never reaches a server instance. */
export const ALLOWED_MCP_METHODS = ['server/discover', 'tools/list', 'tools/call', 'ping'] as const;

/**
 * The stateless HTTP revision (MCP spec 2026-07-28). The SDK serves it with createMcpHandler and does
 * not export the constant; 2025-era (initialize handshake) traffic is refused with legacy: 'reject'.
 */
export const MCP_PROTOCOL_VERSION = '2026-07-28';
export const SUPPORTED_HTTP_VERSIONS: readonly string[] = [MCP_PROTOCOL_VERSION];

const deny = (status: number, message: string): GuardResult => ({ ok: false, status, message });

export function checkRequest(req: GuardRequest, config: GuardConfig): GuardResult {
  if (req.path !== '/mcp') return deny(404, 'Not found');
  // Stateless endpoint: no GET stream and no DELETE session to end.
  if (req.method !== 'POST') return deny(405, 'Method not allowed: this stateless endpoint only accepts POST');

  const origin = req.headers['origin'];
  if (!origin || !config.allowedOrigins.includes(origin)) return deny(403, 'Forbidden: Origin is not on the allowlist');

  const host = req.headers['host'];
  if (!host || !config.allowedHosts.includes(host)) return deny(403, 'Forbidden: Host is not on the allowlist');

  const version = req.headers['mcp-protocol-version'];
  if (!version) return deny(400, 'Missing MCP-Protocol-Version header');
  if (!SUPPORTED_HTTP_VERSIONS.includes(version)) {
    return deny(400, `Unsupported MCP-Protocol-Version ${version}; supported: ${SUPPORTED_HTTP_VERSIONS.join(', ')}`);
  }

  const mcpMethod = req.headers['mcp-method'];
  if (!mcpMethod) return deny(400, 'Missing Mcp-Method header');
  if (!(ALLOWED_MCP_METHODS as readonly string[]).includes(mcpMethod)) return deny(403, `Mcp-Method ${mcpMethod} is not served here`);

  const type = req.headers['content-type'] ?? '';
  if (!/^application\/json\b/i.test(type)) return deny(415, 'Content-Type must be application/json');

  return { ok: true };
}
