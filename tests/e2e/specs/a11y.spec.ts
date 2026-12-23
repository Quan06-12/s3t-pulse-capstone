import { test, expect } from '@playwright/test';
import { expectNoAxeViolations, expectNoKeyboardTrap, smallTargets, watchCsp } from '../support/a11y.js';
import { mockApi } from '../support/mockApi.js';

// WCAG 2.2 AA on every route, in both themes, with real data from the mocked API (M4 + Bonus A4).
const ROUTES = [
  { path: '/', ready: 'S3T Pulse' },
  { path: '/reels', ready: 'of 3 reels' },
  { path: '/dossier/case-001', ready: 'Petition signatures' },
  { path: '/tracker', ready: 'Current losing streak' },
  { path: '/agent', ready: 'Agent console' },
  { path: '/no-such-page', ready: 'Page not found' },
];

for (const theme of ['dark', 'light'] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => window.localStorage.setItem('s3t-pulse:theme', t), theme);
      await mockApi(page);
    });

    for (const route of ROUTES) {
      test(`${route.path}: no axe violations, 44px targets, no keyboard trap, no CSP violation`, async ({ page }) => {
        const cspViolations = watchCsp(page);
        await page.goto(route.path);
        await expect(page.getByText(route.ready).first()).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expectNoAxeViolations(page);
        expect(await smallTargets(page)).toEqual([]);
        await expectNoKeyboardTrap(page);
        expect(cspViolations()).toEqual([]);
      });
    }
  });
}
