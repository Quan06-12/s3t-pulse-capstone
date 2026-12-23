import type { MatchResult } from './league.js';
import type { MatchDoc } from '../models/Match.js';
import type { ReactionDoc } from '../models/Reaction.js';

type WithId<T> = T & { _id: { toString(): string } };

// Mongo document -> plain league input (the pure functions never see Mongoose types).
export function toMatchResult(doc: WithId<MatchDoc>): MatchResult {
  return {
    id: doc._id.toString(),
    matchday: doc.matchday,
    playedAt: new Date(doc.playedAt),
    home: doc.home,
    away: doc.away,
    homeGoals: doc.homeGoals,
    awayGoals: doc.awayGoals,
  };
}

// Public JSON for a match (createdBy uid and the idempotency key stay on the server).
export function toMatchJson(doc: WithId<MatchDoc>) {
  const m = toMatchResult(doc);
  return { ...m, playedAt: m.playedAt.toISOString() };
}

// Public JSON for a reaction (authorUid stays on the server; the display name is enough).
export function toReactionJson(doc: WithId<ReactionDoc>) {
  return {
    _id: doc._id.toString(),
    matchId: doc.matchId.toString(),
    username: doc.username,
    mood: doc.mood,
    text: doc.text,
    createdAt: new Date(doc.createdAt).toISOString(),
    expiresAt: new Date(doc.expiresAt).toISOString(),
    // Lets the poster's tab recognise its own Pusher echo (Bonus A1). A random UUID, not personal data.
    clientRequestId: doc.clientRequestId,
  };
}
