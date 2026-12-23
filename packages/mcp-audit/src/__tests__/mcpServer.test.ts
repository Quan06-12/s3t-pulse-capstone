import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MockLanguageModelV4 } from 'ai/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PACKAGE_ROOT } from '../config.js';
import { createDevAgent } from '../agent/devAgent.js';
import { connectDevServer, TSX_CLI } from '../agent/mcpClient.js';

const TSX = TSX_CLI;
const SERVER = path.join(PACKAGE_ROOT, 'src', 'server.ts');

describe('MCP server over stdio', () => {
  let client: Awaited<ReturnType<typeof connectDevServer>>;

  beforeAll(async () => {
    client = await connectDevServer({ SCAN_ROOT: 'fixtures', PATCH_ROOT: 'fixtures/broken-page' });
  }, 30_000);
  afterAll(async () => client?.close());

  it('exposes exactly the three tools with the right safety annotations', async () => {
    const { tools } = await client.listTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t.annotations]));
    expect(Object.keys(byName).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
    expect(byName['scan_env_secrets']?.readOnlyHint).toBe(true);
    expect(byName['audit_wcag_route']?.readOnlyHint).toBe(true);
    expect(byName['propose_a11y_patch']?.readOnlyHint).toBe(false);
    expect(byName['propose_a11y_patch']?.destructiveHint).toBe(true);
  });

  it('returns a tool error (not a crash) for a path outside the scan root', async () => {
    const result = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '../..' } });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('outside the allowed folder');
  });

  it(
    'writes only JSON-RPC to stdout; logs go to stderr',
    async () => {
      const child = spawn(process.execPath, [TSX, SERVER], { cwd: PACKAGE_ROOT });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
      child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
      const send = (msg: object) => child.stdin.write(`${JSON.stringify(msg)}\n`);
      send({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } },
      });
      send({ jsonrpc: '2.0', method: 'notifications/initialized' });
      send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no tools/list response')), 20_000);
        child.stdout.on('data', () => {
          if (stdout.includes('"id":2')) {
            clearTimeout(timer);
            resolve();
          }
        });
      });
      child.kill();

      const lines = stdout.split('\n').filter((l) => l.trim());
      expect(lines.length).toBeGreaterThanOrEqual(2);
      for (const line of lines) expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' });
      expect(stderr).toContain('stdio ready');
    },
    30_000,
  );

  it(
    'agent + real MCP tools: the mutating tool waits for approval and the file stays unchanged',
    async () => {
      const sandbox = await mkdtemp(path.join(tmpdir(), 'hw2-sandbox-'));
      await cp(path.join(PACKAGE_ROOT, 'fixtures', 'broken-page'), sandbox, { recursive: true });
      const before = await readFile(path.join(sandbox, 'index.html'), 'utf8');
      const sandboxClient = await connectDevServer({ PATCH_ROOT: sandbox });
      try {
        const model = new MockLanguageModelV4({
          doGenerate: async () => ({
            content: [
              {
                type: 'tool-call' as const,
                toolCallId: 'call-1',
                toolName: 'propose_a11y_patch',
                input: JSON.stringify({ file: 'index.html', find: '<html>', replace: '<html lang="en">', reason: 'html-has-lang' }),
              },
            ],
            finishReason: { unified: 'tool-calls' as const, raw: 'tool_calls' },
            usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
            warnings: [],
          }),
        });
        const result = await createDevAgent(model, await sandboxClient.tools()).generate({ prompt: 'fix lang' });
        expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(true);
        expect(await readFile(path.join(sandbox, 'index.html'), 'utf8')).toBe(before);
      } finally {
        await sandboxClient.close();
      }
    },
    30_000,
  );
});