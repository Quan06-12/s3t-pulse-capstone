import { Router } from 'express';
import { FOCUS_TEAM } from '../lib/league.js';
import { toReactionJson } from '../lib/serialize.js';
import { currentUser, displayName, verifyFirebaseToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { Match } from '../models/Match.js';
import { REACTION_LIFETIME_MS, Reaction } from '../models/Reaction.js';
import { CreateReactionSchema } from '../schemas/reaction.js';

export const reactionsRouter = Router();

const MAX_REACTIONS = 30;
const DUPLICATE_KEY = 11000;

// GET /api/reactions - reactions that have not expired yet, newest first.
// The TTL monitor deletes expired documents only about once a minute, so the query filters too.
reactionsRouter.get('/', async (_req, res) => {
  const docs = await Reaction.find({ expiresAt: { $gt: new Date() } })
    .sort({ createdAt: -1 })
    .limit(MAX_REACTIONS)
    .lean();
  res.json(docs.map(toReactionJson));
});

// POST /api/reactions - 401 without a token; 400 for bad input or a match Man Dan FC did not play.
// The same clientRequestId twice returns the first reaction (200) instead of a duplicate story.
reactionsRouter.post('/', verifyFirebaseToken, async (req, res) => {
  const input = CreateReactionSchema.parse(req.body);
  const user = currentUser(req);

  const existing = await Reaction.findOne({ clientRequestId: input.clientRequestId }).lean();
  if (existing) {
    if (existing.authorUid !== user.uid) throw new HttpError(409, 'clientRequestId already used');
    res.status(200).json(toReactionJson(existing));
    return;
  }

  const match = await Match.findById(input.matchId).lean();
  if (!match || (match.home !== FOCUS_TEAM && match.away !== FOCUS_TEAM)) {
    throw new HttpError(400, `matchId must be a ${FOCUS_TEAM} match`);
  }

  try {
    const reaction = await Reaction.create({
      matchId: match._id,
      authorUid: user.uid,
      username: displayName(user),
      mood: input.mood,
      text: input.text,
      clientRequestId: input.clientRequestId,
      expiresAt: new Date(Date.now() + REACTION_LIFETIME_MS),
    });
    res.status(201).json(toReactionJson(reaction));
  } catch (err) {
    if ((err as { code?: number }).code !== DUPLICATE_KEY) throw err;
    const raced = await Reaction.findOne({ clientRequestId: input.clientRequestId }).lean();
    if (!raced || raced.authorUid !== user.uid) throw new HttpError(409, 'clientRequestId already used');
    res.status(200).json(toReactionJson(raced));
  }
});
