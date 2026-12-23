// Pure Markdown builder for the PR review comment (Bonus A3 step 4). No I/O, so it is unit-tested.

export interface RouteResult {
  route: string;
  /** null when the audit tool returned an error (the message is in `error`) */
  violations: { id: string; impact: string; help: string }[] | null;
  error?: string;
  lcpMs: number | null;
  cls: number | null;
}

export interface SecretResult {
  dir: string;
  findings: { file: string; line: number; rule: string; severity: string }[];
  error?: string;
}

export interface ReviewInput {
  sha: string;
  routes: RouteResult[];
  secrets: SecretResult[];
  /** Gemini's summary (untrusted model text), or the reason there is none */
  summary: { text: string; model: string } | { skipped: string };
}

// Budgets (web.dev "good" thresholds). Over budget is a regression flag, not an auto-reject.
export const LCP_BUDGET_MS = 2500;
export const CLS_BUDGET = 0.1;
const BLOCKING_IMPACTS = new Set(['critical', 'serious']);
const BLOCKING_SEVERITIES = new Set(['critical', 'high']);

/** Untrusted text into Markdown: no HTML, no @mentions that would ping people, no table breaks, bounded length. */
export function sanitizeModelText(text: string, max = 2500): string {
  const clean = text
    .replace(/<[^>]*>/g, '')
    .replace(/@(?=[\w-])/g, '@\u200b')
    .replace(/\r/g, '')
    .trim();
  if (clean.length <= max) return clean;
  // Cut at the last full line that fits, so a bullet is never chopped mid-word.
  const cut = clean.slice(0, max);
  const lastBreak = cut.lastIndexOf('\n');
  return `${lastBreak > max / 2 ? cut.slice(0, lastBreak) : cut}\n\n_(summary shortened)_`;
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function blockingIssues(input: ReviewInput): string[] {
  const issues: string[] = [];
  for (const r of input.routes) {
    if (r.violations === null) issues.push(`${r.route}: accessibility audit failed (${r.error ?? 'unknown error'})`);
    for (const v of r.violations ?? []) if (BLOCKING_IMPACTS.has(v.impact)) issues.push(`${r.route}: ${v.impact} ${v.id}`);
  }
  for (const s of input.secrets) {
    if (s.error) issues.push(`${s.dir}: secret scan failed (${s.error})`);
    for (const f of s.findings) if (BLOCKING_SEVERITIES.has(f.severity)) issues.push(`${s.dir}/${f.file}:${f.line} ${f.severity} ${f.rule}`);
  }
  return issues;
}

export function buildReview(input: ReviewInput): string {
  const lines: string[] = [];
  const blocking = blockingIssues(input);
  lines.push('<!-- s3t-pulse-pr-reviewer -->');
  lines.push(`## S3T Pulse automated review · \`${input.sha.slice(0, 7)}\``);
  lines.push('');
  lines.push(
    blocking.length === 0
      ? '**Result: no blocking findings.** A maintainer still has to review and approve before merge.'
      : `**Result: ${blocking.length} blocking finding(s).** Fix them, then ask a maintainer to review.`,
  );
  lines.push('');
  lines.push('### Accessibility (axe WCAG 2.2 AA) and loading performance');
  lines.push('');
  lines.push('| Route | A11y violations | Worst impact | LCP | CLS | Status |');
  lines.push('|---|---:|---|---:|---:|---|');
  const order = ['critical', 'serious', 'moderate', 'minor'];
  for (const r of input.routes) {
    const v = r.violations;
    const worst = v && v.length ? order.find((o) => v.some((x) => x.impact === o)) ?? v[0]!.impact : '—';
    const lcp = r.lcpMs === null ? 'n/a' : `${Math.round(r.lcpMs)} ms`;
    const cls = r.cls === null ? 'n/a' : r.cls.toFixed(3);
    const perfFlag = (r.lcpMs !== null && r.lcpMs > LCP_BUDGET_MS) || (r.cls !== null && r.cls > CLS_BUDGET);
    const a11yFlag = v === null || v.some((x) => BLOCKING_IMPACTS.has(x.impact));
    const status = a11yFlag ? '❌ blocking' : perfFlag ? '⚠️ over budget' : '✅';
    lines.push(`| \`${cell(r.route)}\` | ${v === null ? 'error' : v.length} | ${worst} | ${lcp} | ${cls} | ${status} |`);
  }
  const details = input.routes.flatMap((r) => (r.violations ?? []).map((v) => `- \`${cell(r.route)}\` **${v.impact}** \`${v.id}\`: ${cell(v.help)}`));
  if (details.length) lines.push('', '<details><summary>Violation details</summary>', '', ...details, '', '</details>');

  lines.push('', '### Secret scan (values are always masked)', '');
  lines.push('| Folder | Findings | Critical/high |');
  lines.push('|---|---:|---:|');
  for (const s of input.secrets) {
    const high = s.findings.filter((f) => BLOCKING_SEVERITIES.has(f.severity)).length;
    lines.push(`| \`${cell(s.dir)}\` | ${s.error ? 'error' : s.findings.length} | ${high} |`);
  }

  lines.push('', '### Model summary', '');
  if ('skipped' in input.summary) {
    lines.push(`_No model summary: ${input.summary.skipped}._`);
  } else {
    lines.push(`_Written by ${input.summary.model} from the read-only MCP tools above. Treat it as a hint, not a verdict._`, '');
    lines.push(...sanitizeModelText(input.summary.text).split('\n').map((l) => `> ${l}`));
  }

  lines.push('', '---', `LCP budget ${LCP_BUDGET_MS} ms, CLS budget ${CLS_BUDGET}, measured on a local preview build in CI. ` +
    'This bot has read-only access: it cannot push, approve or merge.');
  return lines.join('\n');
}
