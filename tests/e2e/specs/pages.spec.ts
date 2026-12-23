import { test, expect } from '@playwright/test';
import { dossier, mockApi, tracker } from '../support/mockApi.js';

test.describe('pages with data', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
  });

  test('tracker shows the streak, the table and fan reactions from the API', async ({ page }) => {
    await page.goto('/tracker');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Man Dan FC');
    await expect(page.getByText(String(tracker.currentLosingStreak), { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('table')).toContainText(tracker.team);
    await expect(page.getByTestId('reactions')).toContainText('Fourth loss in a row.');
  });

  test('dossier shows the petition count; signing needs Firebase, which this build does not have', async ({ page }) => {
    await page.goto(`/dossier/${dossier.slug}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(dossier.title);
    await expect(page.getByText(dossier.signatureCount.toLocaleString('en-US'), { exact: true })).toBeVisible();
    await expect(page.getByText('Signing is unavailable')).toBeVisible();
  });

  test('an unknown dossier is a 404 page, not an error', async ({ page }) => {
    await page.goto('/dossier/case-999');
    await expect(page.getByRole('heading', { name: 'Dossier not found' })).toBeVisible();
  });

  test('reel filters live in the URL and survive a reload', async ({ page }) => {
    await page.goto('/reels');
    await expect(page.locator('.reel-count')).toHaveText('3 of 3 reels');
    await page.getByLabel('Player').selectOption('TanVuu');
    await expect(page).toHaveURL(/player=TanVuu/);
    await expect(page.locator('.reel-count')).toHaveText('1 of 3 reels');
    await page.reload();
    await expect(page.locator('.reel-count')).toHaveText('1 of 3 reels');
  });

  test('agent console lists the 5 WebMCP tools and llms.txt is served', async ({ page, request }) => {
    await page.goto('/agent');
    for (const tool of ['searchEvidenceReels', 'getDossier', 'getTrackerSummary', 'signPetition', 'draftFanReaction']) {
      await expect(page.getByText(tool, { exact: true }).first()).toBeVisible();
    }
    const llms = await request.get('/llms.txt');
    expect(llms.ok()).toBe(true);
    expect(await llms.text()).toContain('S3T Pulse');
  });

  test('the first page load does not download Firebase or Sentry (lazy chunks)', async ({ page, request }) => {
    // The build must not even preload them: before M4, index.html had <link rel="modulepreload"> for Firebase.
    const html = await (await request.get('/')).text();
    expect(html).not.toMatch(/modulepreload[^>]+(firebase|sentry)/);
    const scripts: string[] = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'script') scripts.push(new URL(r.url()).pathname);
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(scripts.some((s) => /firebase|sentry/.test(s))).toBe(false);
  });
});

test('the preview serves the production security headers (vercel.json)', async ({ request }) => {
  const res = await request.get('/');
  const csp = res.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
});

test.describe('when the API is down', () => {
  test('tracker and reels show an error message instead of a blank page', async ({ page }) => {
    await mockApi(page, { down: true });
    await page.goto('/tracker');
    await expect(page.getByRole('alert').first()).toContainText('Could not load the tracker');
    await page.goto('/reels');
    await expect(page.getByRole('alert').first()).toContainText('Could not load the reels');
  });
});
