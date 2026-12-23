import { z } from 'zod';

// Runtime contracts for everything the tracker receives (REST and Pusher). The server builds
// these shapes in apps/api/src/lib/league.ts; nothing reaches React state without passing here.
export const OutcomeSchema = z.enum(['W', 'D', 'L']);
export type Outcome = z.infer<typeof OutcomeSchema>;

export const StandingRowSchema = z.object({
  position: z.number().int().positive(),
  team: z.string().min(1),
  played: z.number().int().min(0),
  won: z.number().int().min(0),
  drawn: z.number().int().min(0),
  lost: z.number().int().min(0),
  goalsFor: z.number().int().min(0),
  goalsAgainst: z.number().int().min(0),
  goalDiff: z.number().int(),
  points: z.number().int().min(0),
  form: z.array(OutcomeSchema).max(5),
});
export type StandingRow = z.infer<typeof StandingRowSchema>;

export const TeamMatchSchema = z.object({
  id: z.string().min(1),
  matchday: z.number().int().positive(),
  playedAt: z.iso.datetime(),
  opponent: z.string().min(1),
  venue: z.enum(['home', 'away']),
  goalsFor: z.number().int().min(0),
  goalsAgainst: z.number().int().min(0),
  outcome: OutcomeSchema,
});
export type TeamMatch = z.infer<typeof TeamMatchSchema>;

export const TrackerSummarySchema = z.object({
  team: z.string().min(1),
  currentLosingStreak: z.number().int().min(0),
  longestLosingStreak: z.number().int().min(0),
  played: z.number().int().min(0),
  position: z.number().int().positive(),
  previousPosition: z.number().int().positive().nullable(),
  positionDelta: z.number().int(),
  secondFromBottom: z.object({ team: z.string(), position: z.number().int().positive(), points: z.number().int().min(0) }),
  pointsGapToSecondFromBottom: z.number().int(),
  isSecondFromBottom: z.boolean(),
  recent: z.array(TeamMatchSchema).max(5),
  standings: z.array(StandingRowSchema).min(2),
  updatedAt: z.iso.datetime(),
});
export type TrackerSummary = z.infer<typeof TrackerSummarySchema>;

export const MOODS = ['furious', 'heartbroken', 'hopeful', 'sarcastic'] as const;
export const MoodSchema = z.enum(MOODS);
export type Mood = z.infer<typeof MoodSchema>;

export const ReactionSchema = z.object({
  _id: z.string().min(1),
  matchId: z.string().min(1),
  username: z.string(),
  mood: MoodSchema,
  text: z.string().max(140),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  // Echoed by the API so the poster's tab can drop its own Pusher copy (Bonus A1).
  clientRequestId: z.uuid().optional(),
});
export type Reaction = z.infer<typeof ReactionSchema>;
export const ReactionListSchema = z.array(ReactionSchema);

export const RecordedMatchSchema = z.object({
  match: z.object({
    id: z.string().min(1),
    matchday: z.number().int(),
    playedAt: z.iso.datetime(),
    home: z.string(),
    away: z.string(),
    homeGoals: z.number().int(),
    awayGoals: z.number().int(),
  }),
  replayed: z.boolean(),
});
export type RecordedMatch = z.infer<typeof RecordedMatchSchema>;

// Form input for the admin result form (validated before the request is sent).
export const ResultInputSchema = z
  .object({
    matchday: z.coerce.number().int().min(1, 'Matchday 1-38').max(38, 'Matchday 1-38'),
    home: z.string().min(1, 'Choose the home team'),
    away: z.string().min(1, 'Choose the away team'),
    homeGoals: z.coerce.number().int().min(0, '0-30').max(30, '0-30'),
    awayGoals: z.coerce.number().int().min(0, '0-30').max(30, '0-30'),
    playedAt: z.string().min(1, 'Kick-off time is required'),
  })
  .refine((v) => v.home !== v.away, { message: 'Home and away must be different teams', path: ['away'] });
export type ResultInput = z.infer<typeof ResultInputSchema>;

export const ReactionInputSchema = z.object({
  matchId: z.string().min(1, 'Choose a match'),
  mood: MoodSchema,
  text: z.string().trim().min(1, 'Write a reaction').max(140, 'At most 140 characters'),
});
export type ReactionInput = z.infer<typeof ReactionInputSchema>;
