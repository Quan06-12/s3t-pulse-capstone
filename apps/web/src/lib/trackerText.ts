import type { Mood, Outcome, Reaction, TrackerSummary } from './trackerSchemas';

// Pure presentation helpers (unit-tested): every sentence the tracker shows comes from here,
// so singular/plural and sign handling are tested once instead of in every component.

export const OUTCOME_LABEL: Record<Outcome, string> = { W: 'Win', D: 'Draw', L: 'Loss' };

export const MOOD_LABEL: Record<Mood, { emoji: string; label: string }> = {
  furious: { emoji: '😡', label: 'Furious' },
  heartbroken: { emoji: '💔', label: 'Heartbroken' },
  hopeful: { emoji: '🙏', label: 'Hopeful' },
  sarcastic: { emoji: '🤡', label: 'Sarcastic' },
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function streakHeadline(streak: number): string {
  if (streak === 0) return 'No current losing streak';
  return `${plural(streak, 'defeat', 'defeats')} in a row`;
}

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
}

export function positionChange(delta: number, previous: number | null): string {
  if (previous === null) return 'No match played yet';
  if (delta === 0) return 'Same place as before the last match';
  return `${delta > 0 ? 'Up' : 'Down'} ${plural(Math.abs(delta), 'place', 'places')} since the last match`;
}

export function gapToSecondFromBottom(s: TrackerSummary): string {
  if (s.isSecondFromBottom) return `${s.team} is 2nd from bottom`;
  const gap = s.pointsGapToSecondFromBottom;
  const who = `${s.secondFromBottom.team} (${ordinal(s.secondFromBottom.position)})`;
  if (gap === 0) return `Level on points with ${who}`;
  return `${plural(Math.abs(gap), 'point', 'points')} ${gap > 0 ? 'above' : 'below'} ${who}`;
}

export function scoreLine(m: { goalsFor: number; goalsAgainst: number; venue: 'home' | 'away'; opponent: string }, team: string): string {
  return m.venue === 'home'
    ? `${team} ${m.goalsFor}–${m.goalsAgainst} ${m.opponent}`
    : `${m.opponent} ${m.goalsAgainst}–${m.goalsFor} ${team}`;
}

// What screen readers hear when a live update changes the tracker (empty = nothing worth saying).
export function liveAnnouncement(prev: TrackerSummary | null, next: TrackerSummary): string {
  if (!prev || prev.updatedAt === next.updatedAt) return '';
  const latest = next.recent[0];
  const result = latest ? `${OUTCOME_LABEL[latest.outcome]}: ${scoreLine(latest, next.team)}. ` : '';
  return `${result}${streakHeadline(next.currentLosingStreak)}. ${ordinal(next.position)} in the table.`;
}

// A Pusher summary can arrive before or after a slower REST response: keep the newest one.
export function newerSummary(current: TrackerSummary | null, incoming: TrackerSummary): TrackerSummary {
  if (!current) return incoming;
  return Date.parse(incoming.updatedAt) >= Date.parse(current.updatedAt) ? incoming : current;
}

// Newest first, deduped by _id (the poster's own copy and the Pusher copy are the same reaction).
export function mergeReaction(list: readonly Reaction[], incoming: Reaction): Reaction[] {
  if (list.some((r) => r._id === incoming._id)) return [...list];
  return [incoming, ...list].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function activeReactions(list: readonly Reaction[], now: number): Reaction[] {
  return list.filter((r) => Date.parse(r.expiresAt) > now);
}

export function timeAgo(iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}
