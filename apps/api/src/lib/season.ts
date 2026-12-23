import { FOCUS_TEAM, LEAGUE_TEAMS, type MatchResult, type Outcome } from './league.js';

// Deterministic demo season for the fictional league: a single round robin (circle method),
// 8 of 9 matchdays played. Man Dan FC's results are scripted so the seeded table shows the
// crisis (4 defeats in a row, 2nd from bottom); everyone else's scores come from team strength
// plus a seeded pseudo-random number, so every seed run produces the same table.

export const PLAYED_MATCHDAYS = 8;
const FOCUS_SCRIPT: Outcome[] = ['W', 'D', 'L', 'D', 'L', 'L', 'L', 'L'];

const STRENGTH: Record<string, number> = {
  'Man Dan FC': 2,
  'Saigon Strikers': 9,
  'Hanoi Harbour': 8,
  'Thu Duc United': 7,
  'Mekong Rovers': 6,
  'Da Lat Highlanders': 5,
  'Hue Imperials': 4,
  'Can Tho Riverside': 3,
  'Vung Tau Mariners': 2,
  'Nha Trang Coast': 1,
};

// Small deterministic PRNG (mulberry32).
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Circle method: team 0 stays fixed, the others rotate; home/away alternates by round.
export function roundRobin(teams: readonly string[]): Array<Array<[string, string]>> {
  const list = [...teams];
  const rounds: Array<Array<[string, string]>> = [];
  for (let r = 0; r < list.length - 1; r++) {
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i < list.length / 2; i++) {
      const a = list[i] as string;
      const b = list[list.length - 1 - i] as string;
      pairs.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    list.splice(1, 0, list.pop() as string);
  }
  return rounds;
}

function scriptedScore(outcome: Outcome, next: () => number): [number, number] {
  const base = Math.floor(next() * 2);
  if (outcome === 'W') return [base + 1 + Math.floor(next() * 2), base];
  if (outcome === 'L') return [base, base + 1 + Math.floor(next() * 2)];
  return [base, base];
}

// Kick-offs: one matchday a week, the last one played two days before `now`.
export function demoSeason(now: Date, seed = 9): Omit<MatchResult, 'id'>[] {
  const next = rng(seed);
  const rounds = roundRobin(LEAGUE_TEAMS);
  const matches: Omit<MatchResult, 'id'>[] = [];
  for (let md = 1; md <= PLAYED_MATCHDAYS; md++) {
    const playedAt = new Date(now.getTime() - ((PLAYED_MATCHDAYS - md) * 7 + 2) * 86_400_000);
    playedAt.setUTCHours(12, 30, 0, 0);
    for (const [home, away] of rounds[md - 1] ?? []) {
      let homeGoals: number;
      let awayGoals: number;
      if (home === FOCUS_TEAM || away === FOCUS_TEAM) {
        const [own, other] = scriptedScore(FOCUS_SCRIPT[md - 1] as Outcome, next);
        [homeGoals, awayGoals] = home === FOCUS_TEAM ? [own, other] : [other, own];
      } else {
        const edge = ((STRENGTH[home] ?? 5) - (STRENGTH[away] ?? 5)) / 10;
        homeGoals = Math.max(0, Math.round(1.4 + edge + (next() - 0.5) * 2.4));
        awayGoals = Math.max(0, Math.round(1.1 - edge + (next() - 0.5) * 2.4));
      }
      matches.push({ matchday: md, playedAt, home, away, homeGoals, awayGoals });
    }
  }
  return matches;
}

// The fixture Man Dan FC plays next (for the demo: record it live and watch the tracker update).
export function nextFocusFixture(): { matchday: number; home: string; away: string } {
  const md = PLAYED_MATCHDAYS + 1;
  const pair = roundRobin(LEAGUE_TEAMS)[md - 1]?.find(([h, a]) => h === FOCUS_TEAM || a === FOCUS_TEAM);
  if (!pair) throw new Error('No fixture for the next matchday');
  return { matchday: md, home: pair[0], away: pair[1] };
}
