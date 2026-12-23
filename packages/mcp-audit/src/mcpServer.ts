import { McpServer } from '@modelcontextprotocol/server';
import type { DevAgentConfig } from './config.js';
import { registerAuditWcagRoute } from './tools/auditWcagRoute.js';
import { registerProposeA11yPatch } from './tools/proposeA11yPatch.js';
import { registerScanEnvSecrets } from './tools/scanEnvSecrets.js';

// Builds the MCP server without connecting a transport, so tests can create it with their own config.
// Three typed tools (slides 20 & 31): two read-only, one mutating that the agent may only run after
// explicit human approval (toolApproval: 'user-approval' on the client side).
export function createDevServer(config: DevAgentConfig) {
  const server = new McpServer({ name: 's3t-pulse-mcp-audit', version: '1.0.0' });
  registerScanEnvSecrets(server, config);
  registerAuditWcagRoute(server, config);
  registerProposeA11yPatch(server, config);
  return server;
}