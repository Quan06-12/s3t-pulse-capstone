import { z } from 'zod';
import { MOODS } from '../models/Reaction.js';

// POST /api/reactions body. The author comes from the verified token, never from the body.
export const CreateReactionSchema = z
  .object({
    clientRequestId: z.uuid(),
    matchId: z.string().regex(/^[a-f\d]{24}$/i, 'must be a match id'),
    mood: z.enum(MOODS),
    text: z.string().trim().min(1).max(140),
  })
  .strict();
