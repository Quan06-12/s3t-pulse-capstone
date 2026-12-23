import AxeBuilder from '@axe-core/playwright';
import type { McpServer } from '@modelcontextprotocol/server';
import { chromium, type Browser } from 'playwright';
import { z } from 'zod/v4';
import type { DevAgentConfig } from '../config.js';
import { fail, ok } from '../lib/toolResult.js';

// WCAG 2.2 AA rule sets in axe-core (2.0 A/AA, 2.1 A/AA, 2.2 AA).
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export interface A11yViolation {
  source: 'axe' | 'aria-snapshot';
  id: string;
  impact: string;
  help: string;
  targets: string[];
  html: string;
}

export interface RouteAuditResult {
  url: string;
  violationCount: number;
  violations: A11yViolation[];
  ariaSnapshot: string;
}

// SSRF guard: only origins listed in AUDIT_ALLOWED_ORIGINS (the local app under test) can be opened.
export function assertAllowedUrl(url: string, allowedOrigins: string[]): URL {
  const parsed = new URL(url);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Only http(s) URLs can be audited');
  if (!allowedOrigins.includes(parsed.origin)) {
    throw new Error(`Origin ${parsed.origin} is not allowed (allowed: ${allowedOrigins.join(', ')})`);
  }
  return parsed;
}

// Heading structure from the accessibility tree (axe treats these as best practice, the spec asks for
// "broken headings"): exactly one h1, and no skipped levels (h1 -> h3).
export function headingIssues(ariaSnapshot: string): A11yViolation[] {
  const levels = [...ariaSnapshot.matchAll(/- heading "([^"]*)" \[level=(\d)\]/g)].map((m) => ({
    name: m[1] ?? '',
    level: Number(m[2]),
  }));
  const issues: A11yViolation[] = [];
  const h1 = levels.filter((h) => h.level === 1).length;
  if (h1 !== 1) {
    issues.push({
      source: 'aria-snapshot',
      id: 'page-has-one-h1',
      impact: 'moderate',
      help: `Page should have exactly one level-1 heading (found ${h1})`,
      targets: [],
      html: '',
    });
  }
  levels.forEach((h, i) => {
    const prev = levels[i - 1];
    if (prev && h.level > prev.level + 1) {
      issues.push({
        source: 'aria-snapshot',
        id: 'heading-level-skipped',
        impact: 'moderate',
        help: `Heading "${h.name}" jumps from level ${prev.level} to level ${h.level}`,
        targets: [],
        html: '',
      });
    }
  });
  return issues;
}

// Tool 2 core: open the route in headless Chromium, read the accessibility tree
// (page.ariaSnapshot) and run axe-core with the WCAG 2.2 AA tags. Read-only: nothing is clicked or typed.
export async function auditWcagRoute(
  url: string,
  options: { allowedOrigins: string[]; chromePath?: string | undefined },
): Promise<RouteAuditResult> {
  const target = assertAllowedUrl(url, options.allowedOrigins);
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({
      headless: true,
      ...(options.chromePath ? { executablePath: options.chromePath } : {}),
    });
    const context = await browser.newContext();
    const page = await context.newPage();
    const response = await page.goto(target.href, { waitUntil: 'load', timeout: 15_000 });
    if (!response || !response.ok()) throw new Error(`GET ${target.href} returned HTTP ${response?.status() ?? 'no response'}`);

    const ariaSnapshot = await page.ariaSnapshot();
    const axe = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

    const violations: A11yViolation[] = [
      ...axe.violations.map((v) => ({
        source: 'axe' as const,
        id: v.id,
        impact: v.impact ?? 'unknown',
        help: v.help,
        targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 10),
        html: v.nodes[0]?.html.slice(0, 200) ?? '',
      })),
      ...headingIssues(ariaSnapshot),
    ];

    return { url: target.href, violationCount: violations.length, violations, ariaSnapshot: ariaSnapshot.slice(0, 4000) };
  } finally {
    await browser?.close();
  }
}

// MCP registration (Tool 2). readOnlyHint: it only reads the page, it never clicks or types.
export function registerAuditWcagRoute(server: McpServer, config: DevAgentConfig): void {
  server.registerTool(
    'audit_wcag_route',
    {
      title: 'Audit WCAG route',
      description:
        'Read-only: open a route of the local app in headless Chromium, capture its accessibility tree ' +
        '(page.ariaSnapshot) and run axe-core with WCAG 2.2 AA tags. Reports unlabelled buttons, missing alt text, ' +
        'missing labels, contrast, language and broken heading order. Only allow-listed local origins can be opened.',
      // Plain string on the wire (some model providers reject JSON-Schema "format"); parsed and allow-listed above.
      inputSchema: z.object({ url: z.string().min(1).describe('Full URL of the route, e.g. http://127.0.0.1:5180/') }),
      outputSchema: z.object({
        url: z.string(),
        violationCount: z.number(),
        violations: z.array(
          z.object({
            source: z.enum(['axe', 'aria-snapshot']),
            id: z.string(),
            impact: z.string(),
            help: z.string(),
            targets: z.array(z.string()),
            html: z.string(),
          }),
        ),
        ariaSnapshot: z.string(),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ url }) => {
      try {
        const result = await auditWcagRoute(url, { allowedOrigins: config.allowedOrigins, chromePath: config.chromePath });
        return ok(`${result.violationCount} accessibility violation(s) on ${result.url}`, { ...result });
      } catch (err) {
        return fail(err);
      }
    },
  );
}