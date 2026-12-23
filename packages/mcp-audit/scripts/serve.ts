import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_ROOT } from '../src/config.js';
import { resolveInside } from '../src/lib/paths.js';

// Tiny static server for the sandbox page, bound to 127.0.0.1 only (not reachable from the network).
const ROOT = path.resolve(PACKAGE_ROOT, process.env['SERVE_ROOT'] ?? '.sandbox/broken-page');
const PORT = Number(process.env['SERVE_PORT'] ?? 5180);
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
    const file = resolveInside(ROOT, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1)));
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`[serve] ${ROOT} on http://127.0.0.1:${PORT}`));