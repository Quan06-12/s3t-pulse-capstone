import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { parse } from '@babel/parser';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import type { DevAgentConfig } from '../config.js';
import { maskSecret } from '../lib/mask.js';
import { resolveInside, toPosix, walkFiles } from '../lib/paths.js';
import { fail, ok } from '../lib/toolResult.js';

const run = promisify(execFile);

// info = a key a human reviewed and allow-listed (e.g. a Firebase web API key, public by design).
export type Severity = 'critical' | 'high' | 'medium' | 'info';

export interface SecretFinding {
  file: string;
  line: number;
  rule: string;
  severity: Severity;
  detail: string; // always masked: never contains the secret itself
  fingerprint?: string; // first 12 hex chars of SHA-256(value): lets a human allow-list a key without storing it
}

export interface AllowlistEntry {
  fingerprint: string;
  reason: string;
}

// Irreversible short id for a secret value, safe to print and to commit in secret-allowlist.json.
export function fingerprintOf(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 12);
}

function keyFinding(file: string, line: number, hit: { rule: string; value: string }): SecretFinding {
  const fingerprint = fingerprintOf(hit.value);
  return {
    file,
    line,
    rule: `hardcoded-${hit.rule}`,
    severity: 'critical',
    detail: `${maskSecret(hit.value)} [fp:${fingerprint}]`,
    fingerprint,
  };
}

// Well-known credential shapes (provider prefixes + fixed lengths), matched inside string literals.
const KEY_PATTERNS: Array<[rule: string, pattern: RegExp]> = [
  ['aws-access-key-id', /\bAKIA[0-9A-Z]{16}\b/],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['slack-token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['stripe-secret-key', /\bsk_live_[A-Za-z0-9]{16,}\b/],
  ['openai-style-key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  ['private-key-block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['credentialed-db-url', /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis):\/\/[^:\s/]+:[^@\s]+@/],
  ['cloudinary-url-with-secret', /\bcloudinary:\/\/\d+:[^@\s]+@/],
];

// Env variable names that must never be exposed to the browser through VITE_*.
const SECRET_NAME = /(SECRET|PRIVATE|PASSWORD|TOKEN|API_SECRET)/;

const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/;
const TEXT_FILE = /\.(?:json|html)$/;
const ENV_FILE = /^\.env(?:\..+)?$/;

// Template placeholders such as mongodb+srv://<user>:<password>@<cluster> are documentation, not secrets.
const PLACEHOLDER = /[<>]|\b(?:your|example|changeme|placeholder|xxx+)\b/i;

function matchKey(text: string): { rule: string; value: string } | null {
  for (const [rule, pattern] of KEY_PATTERNS) {
    const m = pattern.exec(text);
    if (m && !PLACEHOLDER.test(m[0])) return { rule, value: m[0] };
  }
  return null;
}

// --- AST pass (JS/TS/JSX/TSX) -------------------------------------------------------------
// A real parser instead of line regexes: comments are ignored for free, multi-line template
// literals are one node, and `import.meta.env.VITE_*` is found as a property access.
type Node = { type: string; loc?: { start: { line: number } } | null; [key: string]: unknown };

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}

function visit(node: Node, onNode: (n: Node) => void): void {
  onNode(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') continue;
    if (Array.isArray(value)) value.forEach((v) => isNode(v) && visit(v, onNode));
    else if (isNode(value)) visit(value, onNode);
  }
}

// import.meta.env.NAME -> "NAME", anything else -> null
function viteEnvName(node: Node): string | null {
  if (node.type !== 'MemberExpression' || node['computed']) return null;
  const object = node['object'];
  const property = node['property'];
  if (!isNode(object) || !isNode(property) || property.type !== 'Identifier') return null;
  if (object.type !== 'MemberExpression' || !isNode(object['property'])) return null;
  const meta = object['object'];
  const envProp = object['property'] as Node;
  if (!isNode(meta) || meta.type !== 'MetaProperty' || envProp['name'] !== 'env') return null;
  return String(property['name']);
}

export function scanSourceAst(source: string, file: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  let ast: Node;
  try {
    ast = parse(source, {
      sourceType: 'unambiguous',
      errorRecovery: true,
      plugins: ['typescript', 'jsx'],
    }) as unknown as Node;
  } catch {
    return scanText(source, file); // unparsable file: fall back to the line scan
  }

  visit(ast, (node) => {
    const line = node.loc?.start.line ?? 0;
    let text: string | null = null;
    if (node.type === 'StringLiteral') text = String(node['value']);
    if (node.type === 'TemplateElement') text = String((node['value'] as { raw?: string } | undefined)?.raw ?? '');
    if (text) {
      const hit = matchKey(text);
      if (hit) findings.push(keyFinding(file, line, hit));
    }
    const envName = viteEnvName(node);
    if (envName && envName.startsWith('VITE_') && SECRET_NAME.test(envName)) {
      findings.push({
        file,
        line,
        rule: 'secret-in-vite-env',
        severity: 'high',
        detail: `${envName} is inlined into the browser bundle by Vite`,
      });
    }
  });
  return findings;
}

// --- Regex pass (JSON, HTML, unparsable code) -----------------------------------------------
export function scanText(source: string, file: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  source.split(/\r?\n/).forEach((text, i) => {
    const hit = matchKey(text);
    if (hit) findings.push(keyFinding(file, i + 1, hit));
  });
  return findings;
}

// --- .env files -------------------------------------------------------------------------------
// "Uncommitted .env configuration": a real .env must be ignored by Git and must not be tracked.
// .env.example must stay a template (no real-looking values).
async function git(cwd: string, args: string[]): Promise<{ code: number }> {
  try {
    await run('git', args, { cwd });
    return { code: 0 };
  } catch (err) {
    const code = (err as { code?: unknown }).code;
    return { code: typeof code === 'number' ? code : -1 };
  }
}

export async function checkEnvFile(absolute: string, file: string): Promise<SecretFinding[]> {
  const name = path.basename(absolute);
  const dir = path.dirname(absolute);
  if (name === '.env.example' || name.endsWith('.example')) {
    return scanText(await readFile(absolute, 'utf8'), file).map((f) => ({
      ...f,
      rule: 'example-file-has-real-value',
      severity: 'high' as const,
    }));
  }

  const tracked = await git(dir, ['ls-files', '--error-unmatch', name]);
  if (tracked.code === 0) {
    return [{ file, line: 1, rule: 'env-file-committed', severity: 'critical', detail: `${name} is tracked by Git; remove it and rotate its keys` }];
  }
  const ignored = await git(dir, ['check-ignore', '-q', name]);
  if (ignored.code === 1) {
    return [{ file, line: 1, rule: 'env-file-not-ignored', severity: 'high', detail: `${name} is not in .gitignore and would be committed` }];
  }
  return []; // ignored (code 0) or not inside a Git repository (128): nothing to report
}

// A secret in a git-ignored local file (e.g. a service-account JSON) is never committed, so it is
// reported as medium, not critical. Build output (dist/) keeps its severity: it is what gets deployed.
async function downgradeIfLocalOnly(absolute: string, file: string, hits: SecretFinding[]): Promise<SecretFinding[]> {
  if (file.split('/').includes('dist')) return hits;
  const ignored = await git(path.dirname(absolute), ['check-ignore', '-q', path.basename(absolute)]);
  if (ignored.code !== 0) return hits;
  return hits.map((f) => ({ ...f, severity: 'medium' as const, detail: `${f.detail}; file is git-ignored (local only)` }));
}

export interface ScanResult {
  root: string;
  dir: string;
  filesScanned: number;
  count: number;
  findings: SecretFinding[];
}

// A reviewed, intentionally public key (listed by fingerprint with a reason) stays visible as info
// instead of failing the scan; anything not on the list keeps its severity.
export function applyAllowlist(findings: SecretFinding[], allowlist: AllowlistEntry[]): SecretFinding[] {
  const reasons = new Map(allowlist.map((e) => [e.fingerprint, e.reason]));
  return findings.map((f) => {
    const reason = f.fingerprint ? reasons.get(f.fingerprint) : undefined;
    return reason ? { ...f, severity: 'info' as const, detail: `${f.detail}; allow-listed: ${reason}` } : f;
  });
}

// Tool 1 core: read-only, bounded to `root`. Values are masked before they leave this function.
export async function scanEnvSecrets(root: string, dir: string, allowlist: AllowlistEntry[] = []): Promise<ScanResult> {
  const start = resolveInside(root, dir);
  const findings: SecretFinding[] = [];
  let filesScanned = 0;

  for await (const absolute of walkFiles(start, (n) => CODE_FILE.test(n) || TEXT_FILE.test(n) || ENV_FILE.test(n))) {
    filesScanned++;
    const file = toPosix(path.relative(root, absolute));
    const name = path.basename(absolute);
    if (ENV_FILE.test(name)) {
      findings.push(...(await checkEnvFile(absolute, file)));
      continue;
    }
    const source = await readFile(absolute, 'utf8');
    const hits = CODE_FILE.test(name) ? scanSourceAst(source, file) : scanText(source, file);
    findings.push(...(hits.length > 0 ? await downgradeIfLocalOnly(absolute, file, hits) : []));
  }

  const reviewed = applyAllowlist(findings, allowlist);
  return { root: toPosix(root), dir, filesScanned, count: reviewed.length, findings: reviewed };
}

// MCP registration (Tool 1). readOnlyHint: the agent may call it without asking the human.
export function registerScanEnvSecrets(server: McpServer, config: DevAgentConfig): void {
  server.registerTool(
    'scan_env_secrets',
    {
      title: 'Scan env secrets',
      description:
        'Read-only AST + regex scan of a project folder for hard-coded API keys, tokens, private keys, secret-looking ' +
        'VITE_* variables and .env files that are committed or not git-ignored. Secret values are always masked.',
      inputSchema: z.object({
        dir: z.string().min(1).describe('Folder relative to the scan root, e.g. "client/src", "client/dist" or "."'),
      }),
      outputSchema: z.object({
        root: z.string(),
        dir: z.string(),
        filesScanned: z.number(),
        count: z.number(),
        findings: z.array(
          z.object({
            file: z.string(),
            line: z.number(),
            rule: z.string(),
            severity: z.enum(['critical', 'high', 'medium', 'info']),
            detail: z.string(),
            fingerprint: z.string().optional(),
          }),
        ),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ dir }) => {
      try {
        const result = await scanEnvSecrets(config.scanRoot, dir, config.allowlist);
        return ok(`${result.count} finding(s) in ${result.filesScanned} file(s) under ${dir}`, { ...result });
      } catch (err) {
        return fail(err);
      }
    },
  );
}