// Pure league logic for the Man Dan FC tracker: no database, no I/O, so every edge case can be
// unit-tested (slide 21: "Vitest streak-edge regression tests"). The API and the Change Stream
// both build their responses with trackerSummary(), so the page and the live updates agree.

export const FOCUS_TEAM = 'Man Dan FC';

// Fictional 10-team league. Order here is not the table order; standings are always computed.
export const LEAGUE_TEAMS = [
  'Man Dan FC',
  'Saigon Strikers',
  'Hanoi Harbour',
  'Thu Duc United',
  'Mekong Rovers',
  'Da Lat Highlanders',
  'Hue Imperials',
  'Can Tho Riverside',
  'Vung Tau Mariners',
  'Nha Trang Coast',
] as const;

export type Outcome = 'W' | 'D' | 'L';

export interface MatchResult {
  id: string;
  matchday: number;
  playedAt: Date;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
}

export interface StandingRow {
  position: number;
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: Outcome[]; // last 5 results, newest first
}

export interface TeamMatch {
  id: string;
  matchday: number;
  playedAt: string;
  opponent: string;
  venue: 'home' | 'away';
  goalsFor: number;
  goalsAgainst: number;
  outcome: Outcome;
}

export interface TrackerSummary {
  team: string;
  currentLosingStreak: number;
  longestLosingStreak: number;
  played: number;
  position: number;
  previousPosition: number | null; // before the team's latest match; null before the first match
  positionDelta: number; // previousPosition - position: positive = climbed, negative = dropped
  secondFromBottom: { team: string; position: number; points: number };
  pointsGapToSecondFromBottom: number; // team points - 2nd-from-bottom points (0 when it is that team)
  isSecondFromBottom: boolean;
  recent: TeamMatch[]; // newest first, at most 5
  standings: StandingRow[];
  updatedAt: string;
}

// Result for one team in one match, or null if the team did not play in it.
export function outcomeFor(match: MatchResult, team: string): Outcome | null {
  if (match.home !== team && match.away !== team) return null;
  const own = match.home === team ? match.homeGoals : match.awayGoals;
  const other = match.home === team ? match.awayGoals : match.homeGoals;
  if (own > other) return 'W';
  if (own < other) return 'L';
  return 'D';
}

// Oldest first. Kick-off time decides; matchday and then id break ties, so the order is the
// same on every call even when two matches share a timestamp or arrive out of order.
export function chronological(matches: readonly MatchResult[]): MatchResult[] {
  return [...matches].sort(
    (a, b) =>
      a.playedAt.getTime() - b.playedAt.getTime() || a.matchday - b.matchday || a.id.localeCompare(b.id),
  );
}

function teamOutcomes(matches: readonly MatchResult[], team: string): Outcome[] {
  return chronological(matches)
    .map((m) => outcomeFor(m, team))
    .filter((o): o is Outcome => o !== null);
}

// Consecutive defeats counted back from the most recent match; a draw or a win ends the streak.
export function currentLosingStreak(matches: readonly MatchResult[], team: string): number {
  const outcomes = teamOutcomes(matches, team);
  let streak = 0;
  for (let i = outcomes.length - 1; i >= 0 && outcomes[i] === 'L'; i--) streak++;
  return streak;
}

export function longestLosingStreak(matches: readonly MatchResult[], team: string): number {
  let longest = 0;
  let run = 0;
  for (const o of teamOutcomes(matches, team)) {
    run = o === 'L' ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

// Points (3/1/0), then goal difference, goals scored, then name, so the order is always total.
export function computeStandings(teams: readonly string[], matches: readonly MatchResult[]): StandingRow[] {
  const rows = new Map<string, Omit<StandingRow, 'position'>>();
  for (const team of teams) {
    rows.set(team, { team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0, points: 0, form: [] });
  }

  for (const match of chronological(matches)) {
    for (const team of [match.home, match.away]) {
      const row = rows.get(team);
      if (!row) throw new Error(`Unknown team "${team}" in match ${match.id}`);
      const outcome = outcomeFor(match, team) as Outcome;
      const scored = team === match.home ? match.homeGoals : match.awayGoals;
      const conceded = team === match.home ? match.awayGoals : match.homeGoals;
      row.played++;
      row.goalsFor += scored;
      row.goalsAgainst += conceded;
      row.goalDiff = row.goalsFor - row.goalsAgainst;
      if (outcome === 'W') row.won++;
      else if (outcome === 'D') row.drawn++;
      else row.lost++;
      row.points = row.won * 3 + row.drawn;
      row.form = [outcome, ...row.form].slice(0, 5);
    }
  }

  return [...rows.values()]
    .sort(
      (a, b) =>
        b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor || a.team.localeCompare(b.team, 'en'),
    )
    .map((row, i) => ({ position: i + 1, ...row }));
}

function toTeamMatch(match: MatchResult, team: string): TeamMatch {
  const home = match.home === team;
  return {
    id: match.id,
    matchday: match.matchday,
    playedAt: match.playedAt.toISOString(),
    opponent: home ? match.away : match.home,
    venue: home ? 'home' : 'away',
    goalsFor: home ? match.homeGoals : match.awayGoals,
    goalsAgainst: home ? match.awayGoals : match.homeGoals,
    outcome: outcomeFor(match, team) as Outcome,
  };
}

export function trackerSummary(
  teams: readonly string[],
  matches: readonly MatchResult[],
  team: string = FOCUS_TEAM,
  now: Date = new Date(),
): TrackerSummary {
  if (!teams.includes(team)) throw new Error(`"${team}" is not in the league`);
  if (teams.length < 2) throw new Error('A league needs at least two teams');

  const ordered = chronological(matches);
  const standings = computeStandings(teams, ordered);
  const own = standings.find((r) => r.team === team) as StandingRow;
  const secondFromBottom = standings[standings.length - 2] as StandingRow;

  // "Before the latest match": every match played strictly before the team's most recent one.
  const teamMatches = ordered.filter((m) => outcomeFor(m, team) !== null);
  const latest = teamMatches.at(-1);
  let previousPosition: number | null = null;
  if (latest) {
    const before = ordered.slice(0, ordered.indexOf(latest));
    previousPosition = (computeStandings(teams, before).find((r) => r.team === team) as StandingRow).position;
  }

  return {
    team,
    currentLosingStreak: currentLosingStreak(ordered, team),
    longestLosingStreak: longestLosingStreak(ordered, team),
    played: own.played,
    position: own.position,
    previousPosition,
    positionDelta: previousPosition === null ? 0 : previousPosition - own.position,
    secondFromBottom: { team: secondFromBottom.team, position: secondFromBottom.position, points: secondFromBottom.points },
    pointsGapToSecondFromBottom: own.points - secondFromBottom.points,
    isSecondFromBottom: secondFromBottom.team === team,
    recent: teamMatches.slice(-5).reverse().map((m) => toTeamMatch(m, team)),
    standings,
    updatedAt: now.toISOString(),
  };
}
