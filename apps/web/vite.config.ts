import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

// `vite preview` serves the build with the SAME security headers as production (vercel.json), so
// the Playwright suite runs under the real Content-Security-Policy. The only change: the API origin
// of this build (e.g. the e2e mock) is added to connect-src.
function previewHeaders(apiBase: string | undefined): Record<string, string> {
  const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as VercelConfig;
  const all = vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? [];
  const out: Record<string, string> = {};
  for (const { key, value } of all) {
    // upgrade-insecure-requests would turn http://127.0.0.1 calls into https:// on a local preview.
    out[key] =
      key === 'Content-Security-Policy'
        ? value.replace('connect-src', `connect-src ${apiBase ? new URL(apiBase).origin : ''}`).replace('; upgrade-insecure-requests', '')
        : value;
  }
  delete out['Strict-Transport-Security']; // never send HSTS from http://localhost
  return out;
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  preview: {
    headers: previewHeaders(loadEnv(mode, process.cwd(), 'VITE_')['VITE_API_BASE_URL'] || process.env['VITE_API_BASE_URL']),
  },
  build: {
    rolldownOptions: {
      output: {
        // Large, rarely-changing libraries get their own cached chunks: an app change does not
        // invalidate the React download. Firebase and Sentry get their own chunks too: both are only
        // ever imported dynamically, so these chunks are fetched after the first paint (M4).
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: 'firebase', test: /node_modules[\\/](firebase|@firebase)[\\/]/ },
            { name: 'sentry', test: /node_modules[\\/]@sentry(-internal)?[\\/]/ },
            // pusher-js is only used by the live pages (dossier, tracker), which are lazy routes.
            { name: 'pusher', test: /node_modules[\\/]pusher-js[\\/]/ },
            // src/zodConfig.ts rides in the vendor chunk next to Zod, so it runs before any app chunk
            // builds a schema (chunk order, not import order, decides when module code runs).
            { name: 'vendor', test: /node_modules[\\/]|src[\\/]zodConfig\.ts$/ },
          ],
        },
      },
    },
  },
}));
