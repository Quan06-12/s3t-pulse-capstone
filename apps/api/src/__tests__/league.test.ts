import { describe, expect, it } from 'vitest';
import {
  chronological,
  computeStandings,
  currentLosingStreak,
  FOCUS_TEAM,
  LEAGUE_TEAMS,
  longestLosingStreak,
  type MatchResult,
  trackerSummary,
} from '../lib/league.js';

const T = FOCUS_TEAM;
let seq = 0;
// Builds a match where the focus team plays `opponent`; goals are from the focus team's side.
function vs(opponent: string, own: number, other: number, matchday: number, home = true, day = matchday): MatchResult {
  seq++;
  const playedAt = new Date(Date.UTC(2026, 7, day, 18));
  return home
    ? { id: `m${String(seq).padStart(4, "0")}`, matchday, playedAt, home: T, away: opponent, homeGoals: own, awayGoals: other }
    : { id: `m${String(seq).padStart(4, "0")}`, matchday, playedAt, home: opponent, away: T, homeGoals: other, awayGoals: own };
}
function game(home: string, away: string, hg: number, ag: number, matchday: number): MatchResult {
  seq++;
  return { id: `m${String(seq).padStart(4, "0")}`, matchday, playedAt: new Date(Date.UTC(2026, 7, matchday, 15)), home, away, homeGoals: hg, awayGoals: ag };
}

describe('losing streak edges', () => {
  it('is 0 before the first match', () => {
    expect(currentLosingStreak([], T)).toBe(0);
    expect(longestLosingStreak([], T)).toBe(0);
  });

  it('counts consecutive defeats from the latest match back', () => {
    const m = [vs('Hue Imperials', 2, 0, 1), vs('Saigon Strikers', 0, 1, 2), vs('Hanoi Harbour', 1, 3, 3, false), vs('Mekong Rovers', 0, 2, 4)];
    expect(currentLosingStreak(m, T)).toBe(3);
  });

  it('is reset by a draw, including a score draw', () => {
    const m = [vs('Hue Imperials', 0, 1, 1), vs('Saigon Strikers', 0, 1, 2), vs('Hanoi Harbour', 2, 2, 3)];
    expect(currentLosingStreak(m, T)).toBe(0);
    expect(longestLosingStreak(m, T)).toBe(2);
  });

  it('uses kick-off time, not array order (results recorded late or out of order)', () => {
    const loss1 = vs('Hue Imperials', 0, 1, 1);
    const win = vs('Saigon Strikers', 3, 0, 2);
    const loss2 = vs('Hanoi Harbour', 0, 1, 3);
    expect(currentLosingStreak([loss2, win, loss1], T)).toBe(1);
  });

  it('breaks a kick-off tie with the matchday (rescheduled game played the same day)', () => {
    const later = vs('Hue Imperials', 0, 2, 5, true, 10); // matchday 5, same timestamp
    const earlier = vs('Saigon Strikers', 1, 0, 4, true, 10); // matchday 4, same timestamp
    expect(chronological([later, earlier]).map((m) => m.matchday)).toEqual([4, 5]);
    expect(currentLosingStreak([later, earlier], T)).toBe(1);
  });

  it('ignores matches the team did not play in', () => {
    const m = [vs('Hue Imperials', 0, 1, 1), game('Saigon Strikers', 'Hanoi Harbour', 0, 0, 2), vs('Mekong Rovers', 0, 1, 3)];
    expect(currentLosingStreak(m, T)).toBe(2);
  });

  it('keeps the longest streak after the current one ends', () => {
    const m = [
      vs('Hue Imperials', 0, 1, 1),
      vs('Saigon Strikers', 0, 1, 2),
      vs('Hanoi Harbour', 0, 1, 3),
      vs('Mekong Rovers', 1, 0, 4),
      vs('Da Lat Highlanders', 0, 1, 5),
    ];
    expect(currentLosingStreak(m, T)).toBe(1);
    expect(longestLosingStreak(m, T)).toBe(3);
  });
});

describe('standings', () => {
  it('lists every team, including teams that have not played, in a stable order', () => {
    const rows = computeStandings(LEAGUE_TEAMS, []);
    expect(rows).toHaveLength(10);
    expect(rows.every((r) => r.points === 0 && r.played === 0)).toBe(true);
    expect(rows.map((r) => r.team)).toEqual([...LEAGUE_TEAMS].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('orders by points, then goal difference, then goals scored', () => {
    const teams = ['A', 'B', 'C', 'D'];
    const rows = computeStandings(teams, [game('A', 'D', 1, 0, 1), game('B', 'C', 3, 2, 1), game('C', 'D', 2, 0, 2)]);
    // A and B: 3 pts, +1; B scored more. C: 3 pts, +1 overall (2-3, 2-0) and 4 goals.
    expect(rows.map((r) => r.team)).toEqual(['C', 'B', 'A', 'D']);
    expect(rows[3]).toMatchObject({ played: 2, lost: 2, goalDiff: -3, points: 0 });
  });

  it('keeps the last five results newest first', () => {
    const m = [1, 2, 3, 4, 5, 6].map((d) => vs('Hue Imperials', d === 6 ? 2 : 0, 1, d));
    const row = computeStandings(LEAGUE_TEAMS, m).find((r) => r.team === T);
    expect(row?.form).toEqual(['W', 'L', 'L', 'L', 'L']);
  });

  it('rejects a match with a team outside the league', () => {
    expect(() => computeStandings(['A', 'B'], [game('A', 'Z', 1, 0, 1)])).toThrow(/Unknown team/);
  });
});

describe('2nd-from-bottom tracker', () => {
  it('reports the gap to the 2nd-from-bottom team and the position change of the latest match', () => {
    const teams = ['Man Dan FC', 'A', 'B', 'C'];
    const m = [
      game('A', 'B', 0, 0, 1),
      game('Man Dan FC', 'C', 2, 0, 1),
      game('A', 'Man Dan FC', 3, 0, 2),
      game('B', 'C', 1, 0, 2),
    ];
    const s = trackerSummary(teams, m, T, new Date('2026-09-01T00:00:00Z'));
    // Table: B 4 pts, A 4 pts (+3, 3 goals), Man Dan 3 pts, C 0.
    expect(s.standings.map((r) => r.team)).toEqual(['A', 'B', 'Man Dan FC', 'C']);
    expect(s).toMatchObject({
      currentLosingStreak: 1,
      position: 3,
      previousPosition: 1,
      positionDelta: -2,
      secondFromBottom: { team: 'Man Dan FC', position: 3, points: 3 },
      pointsGapToSecondFromBottom: 0,
      isSecondFromBottom: true,
    });
    expect(s.recent[0]).toMatchObject({ opponent: 'A', venue: 'away', goalsFor: 0, goalsAgainst: 3, outcome: 'L' });
  });

  it('has no previous position and no change before the first match', () => {
    const s = trackerSummary(LEAGUE_TEAMS, []);
    expect(s).toMatchObject({ played: 0, previousPosition: null, positionDelta: 0, currentLosingStreak: 0, recent: [] });
    expect(s.secondFromBottom.position).toBe(9);
  });

  it('shows a positive gap when the team is above the 2nd-from-bottom place', () => {
    const teams = ['Man Dan FC', 'A', 'B'];
    const s = trackerSummary(teams, [game('Man Dan FC', 'A', 1, 0, 1)]);
    // Table: Man Dan 3, B 0 (GD 0), A 0 (GD -1): B is 2nd from bottom.
    expect(s.secondFromBottom.team).toBe('B');
    expect(s.pointsGapToSecondFromBottom).toBe(3);
    expect(s.isSecondFromBottom).toBe(false);
  });

  it('refuses a focus team that is not in the league', () => {
    expect(() => trackerSummary(['A', 'B'], [], 'Man Dan FC')).toThrow(/not in the league/);
  });
});
