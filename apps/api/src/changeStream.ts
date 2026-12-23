import type { mongo } from 'mongoose';
import { pusher } from './lib/pusher.js';
import { REACTION_INSERTED, REACTIONS_CHANNEL, TRACKER_CHANNEL, TRACKER_UPDATED } from './lib/realtime.js';
import { toReactionJson } from './lib/serialize.js';
import { loadTrackerSummary } from './lib/tracker.js';
import { Match } from './models/Match.js';
import { Reaction, type ReactionDoc } from './models/Reaction.js';

type WithId<T> = T & { _id: { toString(): string } };
type AnyChange = mongo.ChangeStreamDocument<mongo.Document>;
type Stream = mongo.ChangeStream<mongo.Document, AnyChange>;
type Open = (pipeline: mongo.Document[], options: mongo.ChangeStreamOptions) => Stream;

const NOT_REPLICA_SET = 40573; // "$changeStream stage is only supported on replica sets"
const PUSHER_MAX_BYTES = 10_240; // Pusher Channels rejects larger event payloads
const streams = new Set<Stream>();

// One resumable Change Stream with exponential-backoff reopen (ported from Lab 6 HW3).
function watchResumable(
  name: string,
  watch: Open,
  pipeline: mongo.Document[],
  onChange: (change: AnyChange) => Promise<void>,
): void {
  let resumeToken: mongo.ResumeToken | undefined;
  let retryMs = 1000;

  const open = () => {
    const stream = watch(pipeline, resumeToken ? { resumeAfter: resumeToken } : {});
    streams.add(stream);

    stream.on('change', (change: AnyChange) => {
      resumeToken = change._id;
      retryMs = 1000;
      onChange(change).catch((err: unknown) => {
        console.error(`[pusher] ${name} trigger failed:`, err instanceof Error ? err.message : 'unknown error');
      });
    });

    stream.on('error', async (err: Error & { code?: number }) => {
      streams.delete(stream);
      await stream.close().catch(() => {});
      if (err.code === NOT_REPLICA_SET) {
        console.error('[changeStream] MongoDB is not a replica set: use Atlas or mongod --replSet');
        return; // retrying cannot fix a configuration problem
      }
      console.error(`[changeStream] ${name}: ${err.message} - reopening in ${retryMs} ms`);
      setTimeout(open, retryMs);
      retryMs = Math.min(retryMs * 2, 30_000);
    });
  };

  open();
  console.log(`[changeStream] watching ${name}`);
}

// Matches: any new, changed or deleted result changes the table, so the whole summary is rebuilt
// and pushed (one payload, the same shape as GET /api/tracker). Bursts of results recorded
// together are coalesced into one broadcast.
let pending: NodeJS.Timeout | undefined;
async function broadcastSummary(): Promise<void> {
  const summary = await loadTrackerSummary();
  const bytes = Buffer.byteLength(JSON.stringify(summary));
  if (bytes > PUSHER_MAX_BYTES) {
    console.error(`[pusher] summary is ${bytes} bytes, over the Pusher limit; clients will refetch on focus`);
    return;
  }
  await pusher.trigger(TRACKER_CHANNEL, TRACKER_UPDATED, summary);
}

function watchMatches(): void {
  watchResumable(
    'matches',
    (p, o) => Match.watch<mongo.Document, AnyChange>(p, o),
    [{ $match: { operationType: { $in: ['insert', 'update', 'replace', 'delete'] } } }],
    async () => {
      clearTimeout(pending);
      pending = setTimeout(() => {
        broadcastSummary().catch((err: unknown) =>
          console.error('[pusher] tracker broadcast failed:', err instanceof Error ? err.message : 'unknown error'),
        );
      }, 300);
    },
  );
}

// Reactions: insert -> full reaction delta. TTL deletions are not broadcast; clients drop
// expired reactions themselves using expiresAt.
function watchReactions(): void {
  watchResumable(
    'reactions',
    (p, o) => Reaction.watch<mongo.Document, AnyChange>(p, o),
    [{ $match: { operationType: 'insert' } }],
    async (change) => {
      if (change.operationType !== 'insert') return;
      await pusher.trigger(REACTIONS_CHANNEL, REACTION_INSERTED, toReactionJson(change.fullDocument as WithId<ReactionDoc>));
    },
  );
}

export function startChangeStreams(): void {
  watchMatches();
  watchReactions();
}

export async function stopChangeStreams(): Promise<void> {
  clearTimeout(pending);
  await Promise.all([...streams].map((s) => s.close().catch(() => {})));
  streams.clear();
}
