import { useCallback, useEffect, useState } from 'react';
import { fetchReactions } from '../lib/trackerApi';
import { subscribe } from '../lib/realtime';
import { activeReactions, mergeReaction } from '../lib/trackerText';
import { ReactionSchema, type Reaction } from '../lib/trackerSchemas';
import type { LoadStatus } from './useTracker';

const MINUTE = 60_000;

// Fan reaction stories: REST load, Pusher "inserted" deltas deduped by _id, and a minute clock
// that hides stories once their 24 h are over (MongoDB's TTL monitor deletes them a bit later).
// Like useTracker, it reloads when the tab becomes visible or the network comes back, so a
// failed first load (e.g. the API waking up from sleep) does not leave the error on screen.
export function useReactions() {
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let controller = new AbortController();

    const load = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetchReactions(signal)
        .then((list) => {
          setReactions((prev) => list.reduce(mergeReaction, prev));
          setStatus('ready');
        })
        .catch(() => {
          if (!signal.aborted) setStatus((prev) => (prev === 'ready' ? prev : 'error'));
        });
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };

    load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', load);
    const unsubscribe = subscribe('pulse-reactions', 'inserted', (raw) => {
      const parsed = ReactionSchema.safeParse(raw);
      if (parsed.success) setReactions((prev) => mergeReaction(prev, parsed.data));
    });
    const timer = setInterval(() => setNow(Date.now()), MINUTE);

    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', load);
      unsubscribe();
      clearInterval(timer);
    };
  }, []);

  // The poster sees their reaction at once; the Pusher copy is then dropped by the _id dedupe.
  const addReaction = useCallback((r: Reaction) => setReactions((prev) => mergeReaction(prev, r)), []);

  return { reactions: activeReactions(reactions, now), status, now, addReaction };
}
