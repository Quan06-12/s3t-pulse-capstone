import { chromium } from 'playwright';

// LCP and CLS for one route of the preview build, read from the browser's own PerformanceObserver
// entries (the same data Chrome DevTools shows). INP needs real user input, so it is measured in
// production with web-vitals + Sentry (M4), not here.
export async function measureVitals(url: string, chromePath?: string): Promise<{ lcpMs: number | null; cls: number | null }> {
  const browser = await chromium.launch(chromePath ? { executablePath: chromePath } : {});
  try {
    const page = await browser.newPage();
    // Plain script text: it runs in the page, so it is not type-checked against Node's lib.
    await page.addInitScript({
      content: `
        window.__lcp = null; window.__cls = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; })
          .observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
          .observe({ type: 'layout-shift', buffered: true });`,
    });
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 });
    await page.waitForTimeout(500);
    return (await page.evaluate('({ lcpMs: window.__lcp, cls: window.__cls })')) as { lcpMs: number | null; cls: number | null };
  } finally {
    await browser.close();
  }
}
