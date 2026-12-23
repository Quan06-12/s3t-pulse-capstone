import { describe, expect, it } from 'vitest';
import { blockingIssues, buildReview, sanitizeModelText, type ReviewInput } from '../review/report.js';

const clean: ReviewInput = {
  sha: 'abcdef1234567',
  routes: [{ route: '/', violations: [], lcpMs: 812.4, cls: 0.01 }],
  secrets: [{ dir: 'apps/web/dist', findings: [] }],
  summary: { skipped: 'no Gemini key in this run' },
};

describe('PR review report', () => {
  it('renders the Markdown table and says a maintainer must still approve', () => {
    const md = buildReview(clean);
    expect(md).toContain('<!-- s3t-pulse-pr-reviewer -->');
    expect(md).toContain('| `/` | 0 | — | 812 ms | 0.010 | ✅ |');
    expect(md).toMatch(/maintainer still has to review and approve/);
    expect(blockingIssues(clean)).toEqual([]);
  });

  it('blocks on serious a11y violations, failed audits and high secrets; perf only warns', () => {
    const bad: ReviewInput = {
      ...clean,
      routes: [
        { route: '/tracker', violations: [{ id: 'color-contrast', impact: 'serious', help: 'Contrast' }], lcpMs: 4000, cls: 0 },
        { route: '/reels', violations: null, error: 'timeout', lcpMs: null, cls: null },
        { route: '/agent', violations: [], lcpMs: 4000, cls: 0.3 },
      ],
      secrets: [{ dir: 'apps/web/dist', findings: [{ file: 'a.js', line: 3, rule: 'google-api-key', severity: 'critical' }] }],
    };
    expect(blockingIssues(bad)).toHaveLength(3);
    const md = buildReview(bad);
    expect(md).toContain('3 blocking finding(s)');
    expect(md).toContain('| `/agent` | 0 | — | 4000 ms | 0.300 | ⚠️ over budget |');
  });

  it('defuses untrusted model text: no HTML, no @mentions, bounded length', () => {
    const out = sanitizeModelText('<img src=x onerror=alert(1)>ping @octocat and @org/team ' + 'x'.repeat(3000));
    expect(out).not.toContain('<img');
    expect(out).not.toMatch(/@[a-z]/i);
    expect(out.length).toBeLessThanOrEqual(2500 + 30);
  });

  it('shortens long summaries at a line break, never mid-bullet', () => {
    const bullets = Array.from({ length: 80 }, (_, i) => `- bullet ${i} ${'word '.repeat(8)}`).join('\n');
    const out = sanitizeModelText(bullets);
    const lines = out.split('\n');
    expect(lines.at(-1)).toBe('_(summary shortened)_');
    expect(lines.at(-3)).toMatch(/^- bullet \d+ (word ){8}$/);
  });
});
