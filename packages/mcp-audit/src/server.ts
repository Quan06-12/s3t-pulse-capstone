import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadConfig } from './config.js';
import { createDevServer } from './mcpServer.js';

// S3T Pulse developer QA MCP server (SDK v2, ported from Lab 6 HW2): served over stdio.
// stdout carries ONLY the JSON-RPC protocol, so every log line goes to stderr (slide 20 transport rule).
const config = loadConfig();

serveStdio(() => createDevServer(config));
console.error(
  `[s3t-pulse-mcp-audit] stdio ready | scan root: ${config.scanRoot} | patch root: ${config.patchRoot} | ` +
    `allowed origins: ${config.allowedOrigins.join(', ')}`,
);