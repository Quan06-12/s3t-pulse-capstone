import { z } from 'zod';
import { getIdToken } from './firebase';
import { ApiError, getJson, postJson } from './http';
import {
  ReactionListSchema,
  ReactionSchema,
  RecordedMatchSchema,
  TrackerSummarySchema,
  type Mood,
  type Reaction,
  type RecordedMatch,
  type TrackerSummary,
} from './trackerSchemas';

// Man Dan FC tracker endpoints (apps/api/src/routes/tracker|matches|reactions.ts).

async function bearer(): Promise<string> {
  const token = await getIdToken();
  if (!token) throw new ApiError(401, 'Please sign in first');
  return token;
}

export function fetchTracker(signal?: AbortSignal): Promise<TrackerSummary> {
  return getJson('/api/tracker', TrackerSummarySchema, signal);
}

export function fetchReactions(signal?: AbortSignal): Promise<Reaction[]> {
  return getJson('/api/reactions', ReactionListSchema, signal);
}

export interface NewResult {
  clientRequestId: string;
  matchday: number;
  playedAt: string; // ISO with offset
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
}

// Admin only (403 for everyone else).
export async function recordResult(input: NewResult): Promise<RecordedMatch> {
  return postJson('/api/matches', input, RecordedMatchSchema, await bearer());
}

// Admin only: removes a result recorded by mistake.
export async function deleteResult(id: string): Promise<{ deleted: string }> {
  return postJson(`/api/matches/${encodeURIComponent(id)}`, undefined, z.object({ deleted: z.string() }), await bearer(), 'DELETE');
}

export async function postReaction(input: { clientRequestId: string; matchId: string; mood: Mood; text: string }): Promise<Reaction> {
  return postJson('/api/reactions', input, ReactionSchema, await bearer());
}
