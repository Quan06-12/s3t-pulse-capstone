import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export async function expectNoAxeViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/**
 * Bonus A4: every interactive element is at least 44 x 44 CSS px, except links inside running text
 * (WCAG 2.5.8 inline exception). Hidden elements and native radio/checkbox inputs wrapped in a
 * larger label (the label is the target) are skipped.
 */
export async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selector = 'a[href],button,input,select,textarea,summary,[role="button"],[tabindex]:not([tabindex="-1"])';
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((el) => el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden')
      .filter((el) => !(el.tagName === 'A' && getComputedStyle(el).display === 'inline'))
      .filter((el) => !(el instanceof HTMLInputElement && ['radio', 'checkbox'].includes(el.type) && el.closest('label')))
      .map((el) => ({ el, r: (el.closest('label') ?? el).getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ el, r }) => `${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
}

/** Tabs through the page; focus must keep moving (no keyboard trap) and always be visible. */
export async function expectNoKeyboardTrap(page: Page, presses = 30): Promise<void> {
  const seen: string[] = [];
  for (let i = 0; i < presses; i += 1) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return { id: 'body', outline: 'n/a' };
      const style = getComputedStyle(el);
      return { id: `${el.tagName}|${(el.innerText || el.getAttribute('aria-label') || '').slice(0, 20)}`, outline: style.outlineStyle };
    });
    seen.push(info.id);
    if (info.id !== 'body') expect(info.outline, `focus ring on ${info.id}`).not.toBe('none');
    const last = seen.slice(-4);
    expect(last.length === 4 && last.every((x) => x === last[0] && x !== 'body'), `keyboard trap at ${info.id}`).toBe(false);
  }
  expect(new Set(seen).size).toBeGreaterThan(3);
}

/** Collects Content-Security-Policy violations (the preview server sends the production CSP). */
export function watchCsp(page: Page): () => string[] {
  const violations: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) violations.push(msg.text().slice(0, 200));
  });
  return () => violations;
}
