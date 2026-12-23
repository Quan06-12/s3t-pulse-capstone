import { API } from './http';

// M4: Sentry error tracking + Core Web Vitals (LCP, INP, CLS are recorded by browserTracingIntegration
// on page-load and interaction spans). Like Firebase, the SDK is NOT in the first bundle: it is
// imported after the first paint. Errors thrown before that are queued and sent once it is ready.
// VITE_SENTRY_DSN is public by design (it only allows sending events); unset = monitoring off.
type SentrySdk = typeof import('@sentry/react');

const dsn = import.meta.env.VITE_SENTRY_DSN;
let sdk: Promise<SentrySdk> | null = null;

export const monitoringEnabled = Boolean(dsn);

export function initMonitoring(): void {
  if (!dsn || sdk) return;
  sdk = import('@sentry/react').then((Sentry) => {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_RELEASE || undefined,
      integrations: [Sentry.browserTracingIntegration()],
      tracesSampleRate: 0.2, // 1 in 5 page loads: enough for Web Vitals, small enough for the free plan
      tracePropagationTargets: [API], // sentry-trace/baggage only go to our API (CORS allows them)
    });
    return Sentry;
  });
}

/** Reports an error caught by an error boundary. Never throws: monitoring must not break the app. */
export function reportError(error: unknown, context: Record<string, unknown> = {}): void {
  if (!dsn) return;
  initMonitoring();
  void sdk?.then((Sentry) => Sentry.captureException(error, { extra: context })).catch(() => {});
}
