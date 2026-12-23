import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchReactions } from '../lib/trackerApi';
import { subscribe } from '../lib/realtime';
import { createFrameBatcher } from '../lib/frameBatch';
import { isOwnEcho } from '../lib/reactionSync';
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
  // clientRequestIds this tab is sending right now: their Pusher echo is dropped (the POST answer is merged instead).
  const activeRequestIds = useRef(new Set<string>());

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
    // Bonus A4: a burst of reactions (right after a goal) renders once per frame, not once per event.
    const batch = createFrameBatcher<Reaction>((items) => setReactions((prev) => items.reduce(mergeReaction, prev)));
    const unsubscribe = subscribe('pulse-reactions', 'inserted', (raw) => {
      const parsed = ReactionSchema.safeParse(raw);
      if (!parsed.success || isOwnEcho(parsed.data, activeRequestIds.current)) return;
      batch.push(parsed.data);
    });
    const timer = setInterval(() => setNow(Date.now()), MINUTE);

    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', load);
      unsubscribe();
      batch.cancel();
      clearInterval(timer);
    };
  }, []);

  // The poster sees their reaction at once; the Pusher copy is then dropped by the _id dedupe.
  const addReaction = useCallback((r: Reaction) => setReactions((prev) => mergeReaction(prev, r)), []);
  const trackRequest = useCallback((id: string) => activeRequestIds.current.add(id), []);
  const untrackRequest = useCallback((id: string) => activeRequestIds.current.delete(id), []);

  return { reactions: activeReactions(reactions, now), status, now, addReaction, trackRequest, untrackRequest };
}
