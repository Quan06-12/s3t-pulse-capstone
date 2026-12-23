import { describe, expect, it } from 'vitest';
import { demoSeason, nextFocusFixture, PLAYED_MATCHDAYS, roundRobin } from '../lib/season.js';
import { FOCUS_TEAM, LEAGUE_TEAMS, trackerSummary } from '../lib/league.js';

const NOW = new Date('2026-12-16T08:00:00Z');

describe('demo season (npm run seed)', () => {
  it('pairs every team exactly once per matchday and every pair exactly once', () => {
    const rounds = roundRobin(LEAGUE_TEAMS);
    expect(rounds).toHaveLength(9);
    for (const round of rounds) expect(new Set(round.flat()).size).toBe(10);
    const pairs = new Set(rounds.flat().map(([h, a]) => [h, a].sort().join('|')));
    expect(pairs.size).toBe(45);
  });

  it('is deterministic and puts Man Dan FC 2nd from bottom on a 4-match losing streak', () => {
    const season = demoSeason(NOW);
    expect(demoSeason(NOW)).toEqual(season);
    expect(season).toHaveLength(PLAYED_MATCHDAYS * 5);
    const s = trackerSummary(LEAGUE_TEAMS, season.map((m, i) => ({ ...m, id: String(i).padStart(3, '0') })), FOCUS_TEAM, NOW);
    expect(s).toMatchObject({ position: 9, isSecondFromBottom: true, currentLosingStreak: 4, played: PLAYED_MATCHDAYS });
    expect(season.every((m) => m.playedAt.getTime() < NOW.getTime())).toBe(true);
  });

  it('names the next Man Dan FC fixture for the live demo', () => {
    expect(nextFocusFixture()).toEqual({ matchday: 9, home: FOCUS_TEAM, away: 'Saigon Strikers' });
  });
});
