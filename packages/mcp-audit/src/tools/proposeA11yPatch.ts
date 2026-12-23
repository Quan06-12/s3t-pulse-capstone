import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { McpServer } from '@modelcontextprotocol/server';
import { createTwoFilesPatch } from 'diff';
import { z } from 'zod/v4';
import type { DevAgentConfig } from '../config.js';
import { resolveInside, toPosix } from '../lib/paths.js';
import { fail, ok } from '../lib/toolResult.js';

// Only markup/style sources can be patched; never config, lockfiles, env files or scripts that run on CI.
const PATCHABLE = /\.(?:tsx|jsx|html|css)$/;
const MAX_REPLACE_CHARS = 2000;

export interface PatchInput {
  file: string; // relative to the patch root
  find: string; // exact text, must occur exactly once
  replace: string;
  reason: string; // which violation this fixes (shown to the human reviewer)
}

export interface PatchPlan {
  absolute: string;
  file: string;
  before: string;
  after: string;
  diff: string; // unified diff, shown to the reviewer before approval
}

// When "find" matches nothing (often because the model copied the browser-serialised HTML from the
// audit, e.g. <img ...> instead of the source <img ... />), show the source lines that start with the
// same tag so the next proposal can use the exact text. Read-only, at most 3 lines from the patch root.
function similarLines(source: string, find: string): string {
  const tag = /<\/?[a-zA-Z][\w-]*/.exec(find)?.[0] ?? find.trim().split(/\s+/)[0] ?? '';
  if (!tag) return '';
  const hits = source
    .split(/\r?\n/)
    .map((text, i) => ({ text: text.trim(), line: i + 1 }))
    .filter((l) => l.text.includes(tag))
    .slice(0, 3);
  return hits.length ? `. Source lines with "${tag}": ${hits.map((h) => `L${h.line}: ${h.text}`).join(' | ')}` : '';
}

// The audit reports HTML as the browser serialises it (<img ...>, <circle ...></circle>), while source
// files often write the same element as <img ... /> or <circle ... />. These are the only rewrites
// tried when the exact text is not found; a variant is used only if it matches exactly once, and the
// diff shows the real source text, so the reviewer still approves exactly what will change.
const VOID_TAGS = 'img|input|br|hr|meta|link|source|area|col|embed|track|wbr';
export function sourceVariants(find: string): string[] {
  const selfClose = (s: string) =>
    s
      .replace(new RegExp(`<(${VOID_TAGS})\\b([^<>]*?)\\s*\\/?>`, 'g'), '<$1$2 />')
      .replace(/<([a-zA-Z][\w-]*)\b([^<>]*?)><\/\1>/g, '<$1$2 />');
  return [...new Set([find, selfClose(find)])];
}

// Pure planning step: validates the request and builds the unified diff without writing anything.
// Used by the tool and by the agent runner to show the diff on the approval prompt.
export async function planA11yPatch(patchRoot: string, input: PatchInput): Promise<PatchPlan> {
  const absolute = resolveInside(patchRoot, input.file);
  if (!PATCHABLE.test(absolute)) throw new Error('Refused: only .tsx, .jsx, .html or .css files can be patched');
  if (input.replace.length > MAX_REPLACE_CHARS) throw new Error(`Refused: replacement is longer than ${MAX_REPLACE_CHARS} characters`);
  if (input.find === input.replace) throw new Error('Refused: "find" and "replace" are identical');

  const before = await readFile(absolute, 'utf8');
  const occurrences = (text: string) => before.split(text).length - 1;
  const count = occurrences(input.find);
  // Exact text first; only if it is absent, the serialisation variants (each must also be unique).
  const find = count === 1 ? input.find : count === 0 ? sourceVariants(input.find).find((v) => occurrences(v) === 1) : undefined;
  if (!find) {
    throw new Error(`Refused: "find" must match exactly once (matched ${count} times)${count === 0 ? similarLines(before, input.find) : ''}`);
  }

  const after = before.replace(find, () => input.replace); // function form: no $& / $1 surprises
  const file = toPosix(path.relative(patchRoot, absolute));
  const diff = createTwoFilesPatch(`a/${file}`, `b/${file}`, before, after, '', '', { context: 2 });
  return { absolute, file, before, after, diff };
}

// The AI SDK runs approved tool calls in parallel. Two patches to the same file would both read the
// old content and the second write would silently drop the first (lost update, seen in the first
// live run). Every write therefore goes through one queue: read -> plan -> write, one at a time.
let writeQueue: Promise<unknown> = Promise.resolve();

function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => undefined);
  return run;
}

// Tool 3 core (MUTATING): re-plans against the current file inside the queue (it may have changed
// since the proposal was shown), then writes. Reached only after the agent's user-approval gate.
export function applyA11yPatch(patchRoot: string, input: PatchInput): Promise<{ file: string; diff: string }> {
  return serialized(async () => {
    const plan = await planA11yPatch(patchRoot, input);
    await writeFile(plan.absolute, plan.after, 'utf8');
    return { file: plan.file, diff: plan.diff };
  });
}

// MCP registration (Tool 3, MUTATING). readOnlyHint false + destructiveHint true tell every MCP client
// that this tool changes files; our agent additionally sets toolApproval 'user-approval' for it.
export function registerProposeA11yPatch(server: McpServer, config: DevAgentConfig): void {
  server.registerTool(
    'propose_a11y_patch',
    {
      title: 'Propose a11y patch (MUTATING)',
      description:
        'MUTATING: replace one exact snippet in a .tsx/.jsx/.html/.css file under the patch root to fix a reported ' +
        'accessibility violation, and return the unified diff. Every call is blocked until a human approves it. ' +
        'Use the smallest possible change; "find" must match exactly once.',
      inputSchema: z.object({
        file: z.string().min(1).describe('File relative to the patch root, e.g. "index.html"'),
        find: z.string().min(1).describe('Exact text to replace (must occur exactly once)'),
        replace: z.string().describe('Replacement text'),
        reason: z.string().min(1).describe('Violation id this fixes, e.g. "image-alt"'),
      }),
      outputSchema: z.object({ file: z.string(), diff: z.string() }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    },
    async (input) => {
      try {
        const result = await applyA11yPatch(config.patchRoot, input);
        console.error(`[propose_a11y_patch] applied to ${result.file} (${input.reason})`);
        return ok(`Patched ${result.file}`, { ...result });
      } catch (err) {
        return fail(err);
      }
    },
  );
}
