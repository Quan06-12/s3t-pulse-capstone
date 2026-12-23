import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchTracker } from '../lib/trackerApi';
import { subscribe } from '../lib/realtime';
import { liveAnnouncement, newerSummary } from '../lib/trackerText';
import { TrackerSummarySchema, type TrackerSummary } from '../lib/trackerSchemas';

export type LoadStatus = 'loading' | 'ready' | 'error';

// Tracker state: one REST load, then whole-summary pushes from the server's Change Stream.
// Also refetches when the tab becomes visible again or the network comes back, so a laptop that
// slept through a match is correct without a reload.
export function useTracker() {
  const [summary, setSummary] = useState<TrackerSummary | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  // Latest summary outside React state, so apply() stays pure and can compare old vs new.
  const latest = useRef<TrackerSummary | null>(null);

  const apply = useCallback((incoming: TrackerSummary, announce: boolean) => {
    const prev = latest.current;
    const next = newerSummary(prev, incoming);
    setStatus('ready');
    setError(null);
    if (next === prev) return; // an older payload arrived late
    latest.current = next;
    setSummary(next);
    if (announce) setAnnouncement(liveAnnouncement(prev, next));
  }, []);

  useEffect(() => {
    let controller = new AbortController();

    const load = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetchTracker(signal)
        .then((s) => apply(s, false))
        .catch((err: unknown) => {
          if (signal.aborted) return;
          setStatus((prev) => (prev === 'ready' ? prev : 'error')); // keep showing the last good table
          setError(err instanceof Error ? err.message : 'Could not load the tracker');
        });
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };

    load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', load);
    const unsubscribe = subscribe('pulse-tracker', 'summary', (raw) => {
      // Untrusted network payload: validate before it touches state.
      const parsed = TrackerSummarySchema.safeParse(raw);
      if (parsed.success) apply(parsed.data, true);
    });

    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', load);
      unsubscribe();
    };
  }, [apply]);

  return { summary, status, error, announcement };
}
