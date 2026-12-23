import { z } from 'zod';
import { LEAGUE_TEAMS } from '../lib/league.js';

const Goals = z.number().int().min(0).max(30);

// POST /api/matches body. Teams must be league members and different from each other.
export const CreateMatchSchema = z
  .object({
    clientRequestId: z.uuid(),
    matchday: z.number().int().min(1).max(38),
    playedAt: z.iso.datetime({ offset: true }),
    home: z.enum(LEAGUE_TEAMS),
    away: z.enum(LEAGUE_TEAMS),
    homeGoals: Goals,
    awayGoals: Goals,
  })
  .strict()
  .refine((m) => m.home !== m.away, { message: 'home and away must be different teams', path: ['away'] })
  .refine((m) => new Date(m.playedAt).getTime() <= Date.now() + 5 * 60_000, {
    message: 'playedAt cannot be in the future (only final results are recorded)',
    path: ['playedAt'],
  });

export type CreateMatchInput = z.infer<typeof CreateMatchSchema>;
