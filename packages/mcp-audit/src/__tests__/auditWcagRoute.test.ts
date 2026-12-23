import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PACKAGE_ROOT } from '../config.js';
import { assertAllowedUrl, auditWcagRoute, headingIssues } from '../tools/auditWcagRoute.js';

const FIXTURE = path.join(PACKAGE_ROOT, 'fixtures', 'broken-page');
let server: Server;
let origin = '';

// Serves the committed fixture on a random 127.0.0.1 port for the real-browser test.
beforeAll(async () => {
  server = createServer(async (req, res) => {
    const name = req.url === '/' ? 'index.html' : (req.url ?? '').slice(1);
    try {
      const body = await readFile(path.join(FIXTURE, path.basename(name)));
      res.writeHead(200, { 'Content-Type': name.endsWith('.svg') ? 'image/svg+xml' : 'text/html; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe('audit_wcag_route', () => {
  it('refuses origins that are not allow-listed (no SSRF)', () => {
    expect(() => assertAllowedUrl('https://example.com/', ['http://127.0.0.1:5180'])).toThrow(/not allowed/);
    expect(() => assertAllowedUrl('file:///etc/passwd', ['http://127.0.0.1:5180'])).toThrow(/http\(s\)/);
  });

  it('detects a skipped heading level and a missing h1 from the aria snapshot', () => {
    const snapshot = '- heading "Board" [level=1]\n- heading "Latest" [level=3]';
    expect(headingIssues(snapshot).map((v) => v.id)).toEqual(['heading-level-skipped']);
    expect(headingIssues('- heading "x" [level=2]').map((v) => v.id)).toEqual(['page-has-one-h1']);
  });

  it(
    'finds the fixture violations in a real headless browser',
    async () => {
      const result = await auditWcagRoute(`${origin}/`, {
        allowedOrigins: [origin],
        chromePath: process.env['CHROME_PATH'] || undefined,
      });
      const ids = result.violations.map((v) => v.id).sort();
      expect(ids).toEqual(['button-name', 'color-contrast', 'heading-level-skipped', 'html-has-lang', 'image-alt']);
      expect(result.ariaSnapshot).toContain('heading "Evidence board" [level=1]');
    },
    60_000,
  );
});