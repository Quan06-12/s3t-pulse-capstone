import { Schema, model, type InferSchemaType } from 'mongoose';
import { LEAGUE_TEAMS } from '../lib/league.js';

// One final result. Only finished matches are stored, so every document counts for the table.
const MatchSchema = new Schema(
  {
    matchday: { type: Number, required: true, min: 1, max: 38 },
    playedAt: { type: Date, required: true },
    home: { type: String, required: true, enum: LEAGUE_TEAMS },
    away: { type: String, required: true, enum: LEAGUE_TEAMS },
    homeGoals: { type: Number, required: true, min: 0, max: 30 },
    awayGoals: { type: Number, required: true, min: 0, max: 30 },
    // Idempotency key from the client: a double-click or a retried request carries the same id,
    // so it can never create a second row and corrupt the streak (unique index below).
    clientRequestId: { type: String, required: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

MatchSchema.index({ clientRequestId: 1 }, { unique: true });
// The same fixture cannot be recorded twice in one matchday.
MatchSchema.index({ matchday: 1, home: 1, away: 1 }, { unique: true });
// Newest first for recent results; the table reads every match (small league).
MatchSchema.index({ playedAt: -1, createdAt: -1 });

export type MatchDoc = InferSchemaType<typeof MatchSchema>;
export const Match = model('Match', MatchSchema);
