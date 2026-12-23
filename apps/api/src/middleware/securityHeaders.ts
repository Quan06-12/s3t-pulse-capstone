import type { NextFunction, Request, Response } from 'express';

// Bonus A4: strict HTTP headers for a JSON-only API (no HTML, scripts or frames are ever served).
// Written by hand instead of adding helmet so every header is visible and explained here.
const HEADERS: Record<string, string> = {
  // Nothing from this origin may run or embed anything; a JSON response has no use for either.
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  // Two years, all subdomains, eligible for the browser preload list (Render serves HTTPS only).
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  // Never let the browser guess a type: a JSON body must not be sniffed into script or HTML.
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // The web app reads the API with CORS (allowlist in app.ts); CORP only limits no-cors embedding.
  'Cross-Origin-Resource-Policy': 'same-site',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'X-DNS-Prefetch-Control': 'off',
};

export const SECURITY_HEADER_NAMES = Object.keys(HEADERS);

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);
  next();
}
