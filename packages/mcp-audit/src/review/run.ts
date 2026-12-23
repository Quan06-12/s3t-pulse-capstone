import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { loadConfig } from '../config.js';
import { connectHttp } from './httpClient.js';
import { summarizeWithGemini } from './gemini.js';
import { blockingIssues, buildReview, type ReviewInput, type RouteResult, type SecretResult } from './report.js';
import { measureVitals } from './vitals.js';

// PR reviewer (Bonus A3). Talks ONLY to the remote read-only MCP endpoint over Streamable HTTP:
//   npm run review -w @s3t-pulse/mcp-audit -- <out.md>
// Env: MCP_HTTP_URL (default http://127.0.0.1:8787/mcp), MCP_HTTP_ORIGIN (default the endpoint origin),
// PREVIEW_URL (default http://127.0.0.1:4173), GITHUB_SHA, GOOGLE_GENERATIVE_AI_API_KEY (optional),
// GEMINI_MODEL. Exit code 1 when there are blocking findings, so the check shows red on the PR.
if (existsSync('.env')) process.loadEnvFile('.env');

const endpoint = process.env['MCP_HTTP_URL'] ?? 'http://127.0.0.1:8787/mcp';
const origin = process.env['MCP_HTTP_ORIGIN'] ?? new URL(endpoint).origin;
const preview = (process.env['PREVIEW_URL'] ?? 'http://127.0.0.1:4173').replace(/\/+$/, '');
const out = process.argv[2] ?? 'review.md';
const ROUTES = ['/', '/reels', '/dossier/case-001', '/tracker', '/agent'];
// The whole tracked repo (configs and tests too, not just src/) plus the built bundle, which is git-ignored.
const SCAN_DIRS = ['.', 'apps/web/dist'];

interface ToolText {
  content?: { type: string; text?: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}
const errorText = (r: ToolText) => (r.content ?? []).map((c) => c.text ?? '').join(' ').slice(0, 200);

const client = await connectHttp(endpoint, origin);
try {
  const names = (await client.listTools()).tools.map((t) => t.name);
  if (names.includes('propose_a11y_patch')) throw new Error('The review endpoint exposes a mutating tool; refusing to run');

  const routes: RouteResult[] = [];
  for (const route of ROUTES) {
    const res = (await client.callTool({ name: 'audit_wcag_route', arguments: { url: `${preview}${route}` } })) as ToolText;
    const vitals = await measureVitals(`${preview}${route}`, loadConfig().chromePath).catch(() => ({ lcpMs: null, cls: null }));
    const data = res.structuredContent as { violations?: { id: string; impact: string; help: string }[] } | undefined;
    routes.push(
      res.isError || !data?.violations
        ? { route, violations: null, error: errorText(res), ...vitals }
        : { route, violations: data.violations.map(({ id, impact, help }) => ({ id, impact, help })), ...vitals },
    );
    console.error(`[review] ${route}: ${res.isError ? 'audit error' : `${data?.violations?.length ?? 0} violation(s)`}`);
  }

  const secrets: SecretResult[] = [];
  for (const dir of SCAN_DIRS) {
    const res = (await client.callTool({ name: 'scan_env_secrets', arguments: { dir } })) as ToolText;
    const data = res.structuredContent as { findings?: SecretResult['findings'] } | undefined;
    secrets.push(res.isError ? { dir, findings: [], error: errorText(res) } : { dir, findings: data?.findings ?? [] });
    console.error(`[review] secrets ${dir}: ${res.isError ? 'scan error' : `${data?.findings?.length ?? 0} finding(s)`}`);
  }

  const input: ReviewInput = { sha: process.env['GITHUB_SHA'] ?? 'local', routes, secrets, summary: { skipped: 'no Gemini key in this run' } };

  const apiKey = process.env['GOOGLE_GENERATIVE_AI_API_KEY'];
  if (apiKey) {
    const model = process.env['GEMINI_MODEL'] || 'gemini-3.5-flash-lite';
    console.error(`[review] asking ${model} (Interactions API, read-only MCP tools)`);
    try {
      const facts = JSON.stringify({ routes, secrets: secrets.map((s) => ({ dir: s.dir, count: s.findings.length })) });
      const text = await summarizeWithGemini({
        apiKey,
        model,
        client,
        prompt: `Preview base URL: ${preview}. Measured results (JSON): ${facts}. Summarise regressions and risks for the reviewer.`,
      });
      input.summary = { text, model };
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      input.summary = { skipped: `Gemini call failed (${e.name})` };
      console.error(`[review] gemini failed: ${e.name}: ${e.message.slice(0, 200)}`);
    }
  } else {
    console.error('[review] no GOOGLE_GENERATIVE_AI_API_KEY (fork PR or not configured): table only');
  }

  await writeFile(out, buildReview(input), 'utf8');
  const blocking = blockingIssues(input);
  console.error(`[review] wrote ${out}; blocking findings: ${blocking.length}`);
  for (const b of blocking) console.error(`  - ${b}`);
  process.exitCode = blocking.length > 0 ? 1 : 0;
} finally {
  await client.close();
}
