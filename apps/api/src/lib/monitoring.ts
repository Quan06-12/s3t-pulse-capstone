import * as Sentry from '@sentry/node';

// M4: Sentry error tracking for the API. Off unless SENTRY_DSN is set (Render env var), so local
// dev and tests send nothing. Only unexpected 5xx errors are reported; 4xx are the client's fault.
// The default integrations do not attach request bodies or cookies, so no tokens or emails leave.
let enabled = false;

export function initMonitoring(dsn: string | undefined, environment: string): void {
  if (!dsn || enabled) return;
  Sentry.init({ dsn, environment, tracesSampleRate: 0.1 });
  enabled = true;
}

export function reportServerError(err: unknown, route: string): void {
  if (!enabled) return;
  Sentry.captureException(err, { tags: { route } });
}

export async function flushMonitoring(): Promise<void> {
  if (enabled) await Sentry.flush(2000);
}
