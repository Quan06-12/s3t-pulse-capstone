import { loadConfig } from '../config.js';
import { createHttpMcpServer } from './httpServer.js';

// Entry: npm run mcp:http -w @s3t-pulse/mcp-audit
// MCP_HTTP_PORT (default 8787) and MCP_HTTP_ALLOWED_ORIGINS (default http://127.0.0.1:<port>).
const port = Number(process.env['MCP_HTTP_PORT'] ?? 8787);
const origins = (process.env['MCP_HTTP_ALLOWED_ORIGINS'] ?? `http://127.0.0.1:${port}`)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const config = loadConfig();
const server = createHttpMcpServer(config, { port, allowedOrigins: origins });
await server.listen();
console.error(
  `[mcp-http] read-only MCP endpoint on http://127.0.0.1:${port}/mcp | origins: ${origins.join(', ')} | ` +
    `audit origins: ${config.allowedOrigins.join(', ')} | scan root: ${config.scanRoot}`,
);

const stop = () => void server.close().then(() => process.exit(0));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
