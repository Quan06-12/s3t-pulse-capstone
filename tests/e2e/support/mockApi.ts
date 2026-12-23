import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { MOCK_API } from '../playwright.config.js';

// Fixtures match the web app's Zod schemas. tracker.json was produced by the API's own pure league
// code (demoSeason + trackerSummary), so the e2e table is the same one the real API returns.
const load = (name: string): unknown => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
export const tracker = load('tracker.json') as { team: string; currentLosingStreak: number; recent: { id: string }[] };
export const dossier = load('dossier.json') as { slug: string; title: string; signatureCount: number };
const reels = load('reels.json');

function reactions() {
  const now = Date.now();
  const matchId = tracker.recent[0]?.id ?? '';
  return [
    { _id: 'r1', matchId, username: 'fan_one', mood: 'furious', text: 'Fourth loss in a row. Enough.', createdAt: new Date(now - 60_000).toISOString(), expiresAt: new Date(now + 86_000_000).toISOString() },
    { _id: 'r2', matchId, username: 'fan_two', mood: 'hopeful', text: 'Next week we turn it around.', createdAt: new Date(now - 3_600_000).toISOString(), expiresAt: new Date(now + 80_000_000).toISOString() },
  ];
}

export interface MockOptions {
  /** Make every API call fail with HTTP 503 (error-state tests). */
  down?: boolean;
}

export async function mockApi(page: Page, options: MockOptions = {}): Promise<void> {
  await page.route(`${MOCK_API}/**`, async (route) => {
    const url = new URL(route.request().url());
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (options.down) return json(503, { error: 'Service unavailable' });

    if (url.pathname === '/api/tracker') return json(200, tracker);
    if (url.pathname === '/api/reactions') return json(200, reactions());
    if (url.pathname === '/api/reels') return json(200, reels);
    if (url.pathname === `/api/dossiers/${dossier.slug}`) return json(200, dossier);
    if (url.pathname.startsWith('/api/dossiers/')) return json(404, { error: 'Dossier not found' });
    return json(404, { error: `No mock for ${url.pathname}` });
  });
}
