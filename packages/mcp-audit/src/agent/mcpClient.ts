import { createRequire } from 'node:module';
import path from 'node:path';
import { createMCPClient } from '@ai-sdk/mcp';
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';
import { PACKAGE_ROOT } from '../config.js';

// Spawns our MCP server over stdio. On Windows .cmd shims (npx, tsx) cannot be spawned directly,
// so the tsx CLI entry is run with the current Node binary. In the npm workspace tsx is hoisted to
// the repo root, so its CLI is resolved through Node instead of a fixed node_modules path.
export const TSX_CLI = createRequire(import.meta.url).resolve('tsx/cli');

export function connectDevServer(env: Record<string, string> = {}) {
  return createMCPClient({
    transport: new StdioMCPTransport({
      command: process.execPath,
      args: [TSX_CLI, path.join(PACKAGE_ROOT, 'src', 'server.ts')],
      env: { ...(process.env as Record<string, string>), ...env },
      stderr: 'inherit',
    }),
  });
}