import { Router } from 'express';
import { z } from 'zod';
import { PLAYERS, ReelModel, STAGES } from '../models/Reel.js';

// Optional filters, checked against the model enums (unknown values -> 400 via errorHandler).
const ReelQuerySchema = z.object({
  player: z.enum(PLAYERS).optional(),
  stage: z.enum(STAGES).optional(),
});

const FIELDS = '-_id slug title playerTag stage zone videoUrl recordedAt telemetry';

export const reelsRouter = Router();

// GET /api/reels?player=Himass&stage=Playoffs -> newest first, at most 50
reelsRouter.get('/', async (req, res) => {
  const { player, stage } = ReelQuerySchema.parse(req.query);
  const filter = { ...(player && { playerTag: player }), ...(stage && { stage }) };
  const items = await ReelModel.find(filter).sort({ recordedAt: -1, _id: -1 }).limit(50).select(FIELDS).lean();
  res.json({ items });
});