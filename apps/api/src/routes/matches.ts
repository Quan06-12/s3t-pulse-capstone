import { Router } from 'express';
import { recordAudit } from '../lib/audit.js';
import { toMatchJson } from '../lib/serialize.js';
import { currentUser, requireAdmin, verifyFirebaseToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { Match } from '../models/Match.js';
import { CreateMatchSchema, type CreateMatchInput } from '../schemas/match.js';

export const matchesRouter = Router();

const DUPLICATE_KEY = 11000;

function sameResult(doc: { matchday: number; home: string; away: string; homeGoals: number; awayGoals: number }, input: CreateMatchInput) {
  return (
    doc.matchday === input.matchday &&
    doc.home === input.home &&
    doc.away === input.away &&
    doc.homeGoals === input.homeGoals &&
    doc.awayGoals === input.awayGoals
  );
}

// A replayed request (double-click, network retry) returns the stored result with 200;
// the same key with different content is a client bug and gets 409.
async function replay(input: CreateMatchInput) {
  const existing = await Match.findOne({ clientRequestId: input.clientRequestId }).lean();
  if (!existing) return null;
  if (!sameResult(existing, input)) throw new HttpError(409, 'clientRequestId was already used for a different result');
  return existing;
}

// POST /api/matches - record a final result. 401 without a token, 403 for non-admins,
// 400 for invalid input, 409 if a team already has a result for that matchday.
matchesRouter.post('/', verifyFirebaseToken, requireAdmin, async (req, res) => {
  const input = CreateMatchSchema.parse(req.body);

  const replayed = await replay(input);
  if (replayed) {
    res.status(200).json({ match: toMatchJson(replayed), replayed: true });
    return;
  }

  const teams = [input.home, input.away];
  // Ignore our own key: a parallel copy of this request may have been stored a moment ago, and it
  // must end as a 200 replay (below), not as a 409 clash.
  const clash = await Match.exists({
    matchday: input.matchday,
    clientRequestId: { $ne: input.clientRequestId },
    $or: [{ home: { $in: teams } }, { away: { $in: teams } }],
  });
  if (clash) throw new HttpError(409, `A team in this fixture already has a result for matchday ${input.matchday}`);

  try {
    const match = await Match.create({ ...input, playedAt: new Date(input.playedAt), createdBy: currentUser(req).uid });
    // Replays (200) are not logged again: only the request that created the result is an action.
    await recordAudit({
      actorId: currentUser(req).uid,
      action: 'MATCH_RECORDED',
      targetType: 'match',
      targetId: match._id.toString(),
      details: { matchday: input.matchday, score: `${input.home} ${input.homeGoals}-${input.awayGoals} ${input.away}` },
    });
    res.status(201).json({ match: toMatchJson(match), replayed: false });
  } catch (err) {
    // Two identical requests raced past the checks above: the unique index lets only one in.
    if ((err as { code?: number }).code !== DUPLICATE_KEY) throw err;
    const raced = await replay(input);
    if (!raced) throw new HttpError(409, 'This fixture already has a result for that matchday');
    res.status(200).json({ match: toMatchJson(raced), replayed: true });
  }
});

// DELETE /api/matches/:id - admins can remove a result recorded by mistake; the Change Stream
// rebuilds and broadcasts the table, so every open tracker corrects itself.
matchesRouter.delete('/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  const id = String(req.params['id']);
  if (!/^[a-f\d]{24}$/i.test(id)) throw new HttpError(400, 'Invalid match id');
  const deleted = await Match.findByIdAndDelete(id).lean();
  if (!deleted) throw new HttpError(404, 'Match not found');
  await recordAudit({
    actorId: currentUser(req).uid,
    action: 'MATCH_DELETED',
    targetType: 'match',
    targetId: id,
    details: { matchday: deleted.matchday, score: `${deleted.home} ${deleted.homeGoals}-${deleted.awayGoals} ${deleted.away}` },
  });
  res.json({ deleted: id });
});
