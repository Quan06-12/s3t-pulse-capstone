import { describe, expect, it } from 'vitest';
import { ApiError } from '../lib/http';
import { classifyFailure, flushQueue, isOwnEcho, toStory, type QueuedReaction, type ReactionPayload } from '../lib/reactionSync';
import type { Reaction } from '../lib/trackerSchemas';

const MATCH = 'a'.repeat(24);

function queued(id: string, authorUid = 'u1', queuedAt = `2026-12-20T10:0${id}:00.000Z`): QueuedReaction {
  return { clientRequestId: `00000000-0000-4000-8000-00000000000${id}`, matchId: MATCH, mood: 'furious', text: `r${id}`, authorUid, username: 'Fan', queuedAt };
}

function saved(p: ReactionPayload): Reaction {
  return {
    _id: `srv-${p.text}`,
    matchId: p.matchId,
    username: 'Fan',
    mood: p.mood,
    text: p.text,
    createdAt: '2026-12-20T11:00:00.000Z',
    expiresAt: '2026-12-21T11:00:00.000Z',
    clientRequestId: p.clientRequestId,
  };
}

function memoryStore(items: QueuedReaction[]) {
  const map = new Map(items.map((i) => [i.clientRequestId, i]));
  return { map, list: async () => [...map.values()], remove: async (id: string) => void map.delete(id) };
}

describe('classifyFailure', () => {
  it('retries network errors, sleeping servers, rate limits and a missing sign-in', () => {
    expect(classifyFailure(new TypeError('Failed to fetch'))).toBe('retry');
    expect(classifyFailure(new ApiError(503, 'down'))).toBe('retry');
    expect(classifyFailure(new ApiError(429, 'slow down'))).toBe('retry');
    expect(classifyFailure(new ApiError(401, 'sign in'))).toBe('retry');
  });

  it('drops what the server rejected', () => {
    expect(classifyFailure(new ApiError(400, 'bad match'))).toBe('drop');
    expect(classifyFailure(new ApiError(409, 'clientRequestId already used'))).toBe('drop');
  });
});

describe('flushQueue', () => {
  it('sends only this user’s items, oldest first, and removes them', async () => {
    const store = memoryStore([queued('2'), queued('1'), queued('3', 'someone-else')]);
    const order: string[] = [];
    const result = await flushQueue(
      { ...store, send: async (p) => (order.push(p.text), saved(p)) },
      'u1',
    );
    expect(order).toEqual(['r1', 'r2']);
    expect(result.sent).toHaveLength(2);
    expect([...store.map.values()].map((q) => q.text)).toEqual(['r3']);
  });

  it('resends the same clientRequestId (the server answers 200 for a duplicate)', async () => {
    const store = memoryStore([queued('1')]);
    let sentId = '';
    await flushQueue({ ...store, send: async (p) => ((sentId = p.clientRequestId), saved(p)) }, 'u1');
    expect(sentId).toBe(queued('1').clientRequestId);
  });

  it('stops at the first network failure and keeps the rest', async () => {
    const store = memoryStore([queued('1'), queued('2')]);
    const result = await flushQueue(
      {
        ...store,
        send: async () => {
          throw new TypeError('Failed to fetch');
        },
      },
      'u1',
    );
    expect(result.kept.map((q) => q.text)).toEqual(['r1', 'r2']);
    expect(store.map.size).toBe(2);
  });

  it('drops a rejected item and carries on', async () => {
    const store = memoryStore([queued('1'), queued('2')]);
    const result = await flushQueue(
      {
        ...store,
        send: async (p) => {
          if (p.text === 'r1') throw new ApiError(400, 'matchId must be a Man Dan FC match');
          return saved(p);
        },
      },
      'u1',
    );
    expect(result.dropped[0]?.message).toMatch(/Man Dan FC/);
    expect(result.sent.map((r) => r.text)).toEqual(['r2']);
    expect(store.map.size).toBe(0);
  });
});

describe('isOwnEcho / toStory', () => {
  it('drops only the Pusher events this tab is still sending', () => {
    const mine = saved(queued('1'));
    const active = new Set([queued('1').clientRequestId]);
    expect(isOwnEcho(mine, active)).toBe(true);
    expect(isOwnEcho(saved(queued('2')), active)).toBe(false);
    const legacy: Reaction = { _id: mine._id, matchId: mine.matchId, username: mine.username, mood: mine.mood, text: mine.text, createdAt: mine.createdAt, expiresAt: mine.expiresAt };
    expect(isOwnEcho(legacy, active)).toBe(false);
  });

  it('builds a local card with a temporary id and the sync state', () => {
    const card = toStory({ ...queued('1') }, 'pending', Date.parse('2026-12-20T10:00:00.000Z'));
    expect(card._id).toBe(`local-${queued('1').clientRequestId}`);
    expect(card.syncState).toBe('pending');
    expect(Date.parse(card.expiresAt) - Date.parse(card.createdAt)).toBe(24 * 60 * 60 * 1000);
  });
});
