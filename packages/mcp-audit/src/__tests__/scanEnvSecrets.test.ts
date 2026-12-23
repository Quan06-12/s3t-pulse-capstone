import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { beforeAll, describe, expect, it } from 'vitest';
import { fingerprintOf, scanEnvSecrets, scanSourceAst } from '../tools/scanEnvSecrets.js';

const git = promisify(execFile);
// Built at runtime so this test file itself never contains a key-shaped string.
const FAKE_GOOGLE_KEY = 'AIza' + 'B'.repeat(35);

let root = '';

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'hw2-scan-'));
  await git('git', ['init', '-q'], { cwd: root });
  await mkdir(path.join(root, 'client', 'src'), { recursive: true });
  await mkdir(path.join(root, 'server'), { recursive: true });
  await writeFile(path.join(root, '.gitignore'), 'server/.env\n*service-account*.json\n');
  await writeFile(
    path.join(root, 'client', 'src', 'leak.ts'),
    [
      `// const old = '${FAKE_GOOGLE_KEY}';`,
      `export const key = '${FAKE_GOOGLE_KEY}';`,
      'export const secret = import.meta.env.VITE_CLOUDINARY_API_SECRET;',
      'export const publicKey = import.meta.env.VITE_PUSHER_KEY;',
    ].join('\n'),
  );
  await writeFile(path.join(root, 'client', '.env.local'), 'TOKEN=1\n'); // not ignored
  await writeFile(path.join(root, 'server', '.env'), 'A=1\n'); // ignored -> fine
  await writeFile(path.join(root, '.env.production'), 'B=2\n');
  await git('git', ['add', '-f', '.env.production'], { cwd: root }); // tracked -> critical
  await writeFile(path.join(root, 'server', '.env.example'), 'MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/db\n');
});

describe('scan_env_secrets', () => {
  it('finds hard-coded keys and secret VITE_ variables through the AST, not in comments', async () => {
    const { findings } = await scanEnvSecrets(root, 'client/src');
    expect(findings.map((f) => `${f.line}:${f.rule}`)).toEqual(['2:hardcoded-google-api-key', '3:secret-in-vite-env']);
  });

  it('never returns the secret value itself', async () => {
    const { findings } = await scanEnvSecrets(root, '.');
    expect(JSON.stringify(findings)).not.toContain(FAKE_GOOGLE_KEY);
    expect(findings.find((f) => f.rule === 'hardcoded-google-api-key')?.detail).toMatch(/^AIza\*+ \(39 chars\) \[fp:[0-9a-f]{12}\]$/);
  });

  it('flags committed and non-ignored .env files but not ignored ones or placeholder examples', async () => {
    const { findings } = await scanEnvSecrets(root, '.');
    const envRules = findings.filter((f) => f.file.includes('.env')).map((f) => `${f.file}:${f.rule}:${f.severity}`);
    expect(envRules.sort()).toEqual([
      '.env.production:env-file-committed:critical',
      'client/.env.local:env-file-not-ignored:high',
    ]);
  });

  it('reports a reviewed, allow-listed public key as info instead of critical', async () => {
    const allowlist = [{ fingerprint: fingerprintOf(FAKE_GOOGLE_KEY), reason: 'Firebase web API key (public by design)' }];
    const { findings } = await scanEnvSecrets(root, 'client/src', allowlist);
    const key = findings.find((f) => f.rule === 'hardcoded-google-api-key');
    expect(key?.severity).toBe('info');
    expect(key?.detail).toContain('allow-listed: Firebase web API key');
    expect(findings.find((f) => f.rule === 'secret-in-vite-env')?.severity).toBe('high'); // not affected
  });

  it('refuses to scan outside the scan root', async () => {
    await expect(scanEnvSecrets(root, '../..')).rejects.toThrow(/outside the allowed folder/);
  });

  it('parses TSX', () => {
    const tsx = `export const A = () => <img src="a.png" data-k={'${FAKE_GOOGLE_KEY}'} />;`;
    expect(scanSourceAst(tsx, 'A.tsx').map((f) => f.rule)).toEqual(['hardcoded-google-api-key']);
  });
});