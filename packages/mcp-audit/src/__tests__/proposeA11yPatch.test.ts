import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyA11yPatch, planA11yPatch } from '../tools/proposeA11yPatch.js';

let root = '';
const page = '<html>\n<body>\n<img src="a.png">\n<button></button>\n<button></button>\n</body>\n</html>\n';

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'hw2-patch-'));
  await writeFile(path.join(root, 'index.html'), page);
  await writeFile(path.join(root, 'build.sh'), 'echo hi\n');
});

const input = { file: 'index.html', find: '<img src="a.png">', replace: '<img src="a.png" alt="Evidence photo">', reason: 'image-alt' };

describe('propose_a11y_patch', () => {
  it('plans a unified diff without writing the file', async () => {
    const plan = await planA11yPatch(root, input);
    expect(plan.diff).toContain('--- a/index.html');
    expect(plan.diff).toContain('-<img src="a.png">');
    expect(plan.diff).toContain('+<img src="a.png" alt="Evidence photo">');
    expect(await readFile(path.join(root, 'index.html'), 'utf8')).toBe(page);
  });

  it('applies exactly one replacement', async () => {
    await applyA11yPatch(root, input);
    expect(await readFile(path.join(root, 'index.html'), 'utf8')).toContain('alt="Evidence photo"');
  });

  it('refuses paths outside the patch root, non-markup files and ambiguous matches', async () => {
    await expect(planA11yPatch(root, { ...input, file: '../outside.html' })).rejects.toThrow(/outside the allowed folder/);
    await expect(planA11yPatch(root, { ...input, file: 'build.sh', find: 'echo' })).rejects.toThrow(/only \.tsx/);
    await expect(planA11yPatch(root, { ...input, find: '<button></button>' })).rejects.toThrow(/matched 2 times/);
  });

  it('applies parallel patches to the same file one after another (no lost update)', async () => {
    await Promise.all([
      applyA11yPatch(root, input),
      applyA11yPatch(root, { file: 'index.html', find: '<html>', replace: '<html lang="en">', reason: 'html-has-lang' }),
    ]);
    const after = await readFile(path.join(root, 'index.html'), 'utf8');
    expect(after).toContain('alt="Evidence photo"');
    expect(after).toContain('<html lang="en">');
  });

  it('shows the exact source lines when "find" matches nothing', async () => {
    await expect(planA11yPatch(root, { ...input, find: '<img src="a.png" />' })).rejects.toThrow(/matched 0 times.*L3: <img src="a.png">/);
  });

  it('accepts the browser-serialised form of a self-closing element and diffs the real source text', async () => {
    await writeFile(path.join(root, 'card.html'), '<p>x</p>\n<img src="b.png" width="4" />\n<svg><circle r="7" /></svg>\n');
    const img = await planA11yPatch(root, { file: 'card.html', find: '<img src="b.png" width="4">', replace: '<img src="b.png" width="4" alt="B">', reason: 'image-alt' });
    expect(img.diff).toContain('-<img src="b.png" width="4" />');
    const svg = await planA11yPatch(root, { file: 'card.html', find: '<svg><circle r="7"></circle></svg>', replace: '<svg aria-hidden="true"><circle r="7" /></svg>', reason: 'x' });
    expect(svg.diff).toContain('-<svg><circle r="7" /></svg>');
  });

  it('treats $ patterns in the replacement literally', async () => {
    await applyA11yPatch(root, { ...input, replace: '<img src="a.png" alt="$& cost">' });
    expect(await readFile(path.join(root, 'index.html'), 'utf8')).toContain('alt="$& cost"');
  });
});
