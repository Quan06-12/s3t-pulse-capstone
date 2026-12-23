import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { listQueued, putQueued, removeQueued } from '../lib/offlineQueue';
import { classifyFailure, flushQueue, type QueuedReaction, type ReactionPayload } from '../lib/reactionSync';
import { postReaction } from '../lib/trackerApi';
import type { Reaction } from '../lib/trackerSchemas';
import type { AuthUser } from '../state/authContext';

interface ReactionsApi {
  addReaction: (r: Reaction) => void;
  trackRequest: (id: string) => void;
  untrackRequest: (id: string) => void;
}

export type SendOutcome = 'posted' | 'queued';

// Fan reaction outbox (Bonus A1). send() posts at once when it can; when the network is down (or the
// API is asleep) the reaction goes to IndexedDB and shows a "Pending Sync" card. The queue is flushed
// when the window fires 'online', on load and when the user signs in. Rejections (4xx) are not retried.
export function useReactionOutbox(user: AuthUser | null, reactions: ReactionsApi) {
  const [queued, setQueued] = useState<QueuedReaction[]>([]);
  const [notice, setNotice] = useState('');
  const flushing = useRef(false);
  const { addReaction, trackRequest, untrackRequest } = reactions;
  const uid = user?.uid ?? null;

  const refresh = useCallback(async (forUid: string | null) => {
    const all = await listQueued();
    startTransition(() => setQueued(forUid ? all.filter((q) => q.authorUid === forUid) : []));
  }, []);

  const send = useCallback(
    async (payload: ReactionPayload): Promise<Reaction> => {
      trackRequest(payload.clientRequestId);
      try {
        return await postReaction(payload);
      } finally {
        untrackRequest(payload.clientRequestId);
      }
    },
    [trackRequest, untrackRequest],
  );

  const flush = useCallback(async () => {
    if (!uid || flushing.current) return;
    flushing.current = true;
    try {
      const result = await flushQueue({ list: listQueued, remove: removeQueued, send }, uid);
      startTransition(() => {
        result.sent.forEach(addReaction);
        if (result.sent.length > 0) setNotice(`${result.sent.length} saved reaction(s) synced.`);
        if (result.dropped.length > 0) setNotice(`A saved reaction was rejected: ${result.dropped[0]!.message}`);
      });
    } finally {
      flushing.current = false;
      await refresh(uid);
    }
  }, [uid, send, addReaction, refresh]);

  useEffect(() => {
    void refresh(uid).then(() => {
      if (navigator.onLine) void flush();
    });
    const onOnline = () => void flush();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [uid, refresh, flush]);

  /** Call inside a transition. Throws only when the server rejected the reaction. */
  const submit = useCallback(
    async (payload: ReactionPayload): Promise<SendOutcome> => {
      if (!user) throw new Error('Please sign in first');
      const enqueue = async () => {
        const item: QueuedReaction = { ...payload, authorUid: user.uid, username: user.username, queuedAt: new Date().toISOString() };
        await putQueued(item);
        startTransition(() => setQueued((prev) => [...prev.filter((q) => q.clientRequestId !== item.clientRequestId), item]));
        return 'queued' as const;
      };

      if (!navigator.onLine) return enqueue();
      try {
        const saved = await send(payload);
        startTransition(() => addReaction(saved));
        return 'posted';
      } catch (err) {
        if (classifyFailure(err) === 'retry') return enqueue();
        throw err;
      }
    },
    [user, send, addReaction],
  );

  return { queued, notice, submit };
}
