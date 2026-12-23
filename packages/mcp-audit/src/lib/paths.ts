import { readdir } from 'node:fs/promises';
import path from 'node:path';

// Resolves `relative` against `root` and refuses anything that escapes it (../, absolute paths).
export function resolveInside(root: string, relative: string): string {
  const target = path.resolve(root, relative);
  const rel = path.relative(root, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Path "${relative}" is outside the allowed folder`);
  }
  return target;
}

const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage', '.vite', '.sandbox', 'test-results']);

// Read-only recursive walk; yields files whose name matches `accept`.
export async function* walkFiles(dir: string, accept: (name: string) => boolean): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walkFiles(full, accept);
    } else if (entry.isFile() && accept(entry.name)) {
      yield full;
    }
  }
}

// Forward slashes in tool output, so results look the same on Windows and in CI.
export const toPosix = (p: string) => p.split(path.sep).join('/');