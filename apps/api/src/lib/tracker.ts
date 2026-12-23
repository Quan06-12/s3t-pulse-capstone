import { LEAGUE_TEAMS, trackerSummary, type TrackerSummary } from './league.js';
import { toMatchResult } from './serialize.js';
import { Match } from '../models/Match.js';

// Reads every final result (a 10-team season is at most 90 documents) and builds the summary
// with the same pure function the tests cover.
export async function loadTrackerSummary(): Promise<TrackerSummary> {
  const docs = await Match.find().lean();
  return trackerSummary(LEAGUE_TEAMS, docs.map(toMatchResult));
}
