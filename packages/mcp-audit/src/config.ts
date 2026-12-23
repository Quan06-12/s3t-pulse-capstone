import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Package root (packages/mcp-audit); every relative setting is resolved from here.
export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const fromPackage = (value: string | undefined, fallback: string) =>
  path.resolve(PACKAGE_ROOT, value && value.trim() ? value : fallback);

export interface AllowedKey {
  fingerprint: string;
  reason: string;
}

// secret-allowlist.json: keys a human reviewed and accepted as public (fingerprint + reason, never the key).
function loadAllowlist(file: string): AllowedKey[] {
  if (!existsSync(file)) return [];
  const raw: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(raw)) throw new Error(`${file} must be a JSON array`);
  return raw.map((entry, i) => {
    const e = entry as Partial<AllowedKey>;
    if (typeof e.fingerprint !== 'string' || !/^[0-9a-f]{12}$/.test(e.fingerprint) || typeof e.reason !== 'string' || !e.reason.trim()) {
      throw new Error(`${file} entry ${i} needs a 12-hex "fingerprint" and a non-empty "reason"`);
    }
    return { fingerprint: e.fingerprint, reason: e.reason.trim() };
  });
}

export interface DevAgentConfig {
  scanRoot: string; // scan_env_secrets may only read inside this folder
  patchRoot: string; // propose_a11y_patch may only write inside this folder
  allowedOrigins: string[]; // audit_wcag_route may only open these origins
  chromePath: string | undefined;
  allowlist: AllowedKey[]; // reviewed public keys, reported as info instead of critical
}

// Read once at startup. The server never takes these from a tool call, so a model cannot widen its own scope.
export function loadConfig(env: NodeJS.ProcessEnv = process.env): DevAgentConfig {
  const origins = (env['AUDIT_ALLOWED_ORIGINS'] ?? 'http://127.0.0.1:5180,http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
    .map((o) => new URL(o).origin);
  const chrome = env['CHROME_PATH']?.trim();
  return {
    scanRoot: fromPackage(env['SCAN_ROOT'], '../..'), // the whole capstone repo
    patchRoot: fromPackage(env['PATCH_ROOT'], '.sandbox/broken-page'),
    allowedOrigins: origins,
    chromePath: chrome ? chrome : undefined,
    allowlist: loadAllowlist(fromPackage(env['SECRET_ALLOWLIST'], 'secret-allowlist.json')),
  };
}