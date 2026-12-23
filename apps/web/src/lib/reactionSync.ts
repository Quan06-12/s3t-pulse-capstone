import { ApiError } from './http';
import type { Mood, Reaction } from './trackerSchemas';

// Pure rules for the fan reaction outbox (Bonus A1): what to do with a failed POST, how to flush
// the IndexedDB queue and which Pusher events are the poster's own echo. No browser APIs here,
// so all of it is unit-tested.

export interface ReactionPayload {
  clientRequestId: string;
  matchId: string;
  mood: Mood;
  text: string;
}

/** A reaction that could not reach the API yet. Kept in IndexedDB until it is sent or rejected. */
export interface QueuedReaction extends ReactionPayload {
  /** Only this user's queue is flushed, so a shared browser never posts as someone else. */
  authorUid: string;
  username: string;
  queuedAt: string;
}

/** A story card plus its sync state; plain server reactions have none. */
export type StoryReaction = Reaction & { syncState?: 'sending' | 'pending' };

/**
 * retry: keep it in the queue (offline, server asleep, rate limit, signed out).
 * drop: the server answered and said no (bad input, wrong match); sending again cannot help.
 */
export function classifyFailure(err: unknown): 'retry' | 'drop' {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 408 || err.status === 429) return 'retry';
    return err.status >= 500 ? 'retry' : 'drop';
  }
  // fetch() rejects with a TypeError when the network is down; anything else is unknown, so keep it.
  return 'retry';
}

export interface FlushDeps {
  list: () => Promise<QueuedReaction[]>;
  remove: (clientRequestId: string) => Promise<void>;
  send: (payload: ReactionPayload) => Promise<Reaction>;
}

export interface FlushResult {
  sent: Reaction[];
  dropped: { item: QueuedReaction; message: string }[];
  kept: QueuedReaction[];
}

const payloadOf = ({ clientRequestId, matchId, mood, text }: QueuedReaction): ReactionPayload => ({
  clientRequestId,
  matchId,
  mood,
  text,
});

/**
 * Sends the user's queued reactions oldest first, one at a time. The same clientRequestId is reused,
 * so a reaction that did reach the server before the connection dropped comes back as HTTP 200, not
 * as a duplicate. Stops at the first retryable failure: the network is still down.
 */
export async function flushQueue(deps: FlushDeps, authorUid: string): Promise<FlushResult> {
  const result: FlushResult = { sent: [], dropped: [], kept: [] };
  const mine = (await deps.list())
    .filter((q) => q.authorUid === authorUid)
    .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));

  for (let i = 0; i < mine.length; i += 1) {
    const item = mine[i]!;
    try {
      result.sent.push(await deps.send(payloadOf(item)));
      await deps.remove(item.clientRequestId);
    } catch (err) {
      if (classifyFailure(err) === 'drop') {
        await deps.remove(item.clientRequestId);
        result.dropped.push({ item, message: err instanceof Error ? err.message : 'Rejected by the server' });
      } else {
        result.kept.push(...mine.slice(i));
        break;
      }
    }
  }
  return result;
}

/** A Pusher "inserted" event carrying a clientRequestId this tab is still sending is its own echo. */
export function isOwnEcho(incoming: Reaction, activeRequestIds: ReadonlySet<string>): boolean {
  return incoming.clientRequestId !== undefined && activeRequestIds.has(incoming.clientRequestId);
}

/** Card shown while a reaction is queued or in flight. The temporary _id never reaches the API. */
export function toStory(item: ReactionPayload & { username: string }, syncState: 'sending' | 'pending', now: number): StoryReaction {
  return {
    _id: `local-${item.clientRequestId}`,
    matchId: item.matchId,
    username: item.username,
    mood: item.mood,
    text: item.text,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    clientRequestId: item.clientRequestId,
    syncState,
  };
}
