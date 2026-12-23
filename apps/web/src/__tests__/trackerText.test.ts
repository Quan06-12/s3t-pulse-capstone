import { describe, expect, it } from 'vitest';
import {
  activeReactions,
  gapToSecondFromBottom,
  liveAnnouncement,
  mergeReaction,
  newerSummary,
  ordinal,
  positionChange,
  scoreLine,
  streakHeadline,
  timeAgo,
} from '../lib/trackerText';
import { TrackerSummarySchema, type Reaction, type TrackerSummary } from '../lib/trackerSchemas';

const base: TrackerSummary = {
  team: 'Man Dan FC',
  currentLosingStreak: 4,
  longestLosingStreak: 4,
  played: 8,
  position: 9,
  previousPosition: 8,
  positionDelta: -1,
  secondFromBottom: { team: 'Man Dan FC', position: 9, points: 5 },
  pointsGapToSecondFromBottom: 0,
  isSecondFromBottom: true,
  recent: [
    { id: 'a', matchday: 8, playedAt: '2026-12-14T12:30:00.000Z', opponent: 'Hanoi Harbour', venue: 'away', goalsFor: 0, goalsAgainst: 2, outcome: 'L' },
  ],
  standings: [],
  updatedAt: '2026-12-16T10:00:00.000Z',
};
const reaction = (id: string, createdAt: string, expiresAt = '2099-01-01T00:00:00.000Z'): Reaction => ({
  _id: id,
  matchId: 'a',
  username: 'fan',
  mood: 'furious',
  text: 'again?',
  createdAt,
  expiresAt,
});

describe('tracker text', () => {
  it('writes the streak headline with singular, plural and zero', () => {
    expect(streakHeadline(0)).toBe('No current losing streak');
    expect(streakHeadline(1)).toBe('1 defeat in a row');
    expect(streakHeadline(4)).toBe('4 defeats in a row');
  });

  it('builds ordinals, including 11th-13th', () => {
    expect([1, 2, 3, 4, 9, 11, 12, 13, 21, 22].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '9th', '11th', '12th', '13th', '21st', '22nd']);
  });

  it('describes the position change since the last match', () => {
    expect(positionChange(0, null)).toBe('No match played yet');
    expect(positionChange(0, 9)).toBe('Same place as before the last match');
    expect(positionChange(-1, 8)).toBe('Down 1 place since the last match');
    expect(positionChange(2, 9)).toBe('Up 2 places since the last match');
  });

  it('describes the gap to the 2nd-from-bottom team in every direction', () => {
    expect(gapToSecondFromBottom(base)).toBe('Man Dan FC is 2nd from bottom');
    const above = { ...base, isSecondFromBottom: false, secondFromBottom: { team: 'Vung Tau Mariners', position: 9, points: 4 }, pointsGapToSecondFromBottom: 1 };
    expect(gapToSecondFromBottom(above)).toBe('1 point above Vung Tau Mariners (9th)');
    expect(gapToSecondFromBottom({ ...above, pointsGapToSecondFromBottom: 0 })).toBe('Level on points with Vung Tau Mariners (9th)');
    expect(gapToSecondFromBottom({ ...above, pointsGapToSecondFromBottom: -3 })).toBe('3 points below Vung Tau Mariners (9th)');
  });

  it('writes the score line from the home side', () => {
    expect(scoreLine({ venue: 'away', opponent: 'Hanoi Harbour', goalsFor: 0, goalsAgainst: 2 }, 'Man Dan FC')).toBe('Hanoi Harbour 2–0 Man Dan FC');
    expect(scoreLine({ venue: 'home', opponent: 'Hue Imperials', goalsFor: 1, goalsAgainst: 1 }, 'Man Dan FC')).toBe('Man Dan FC 1–1 Hue Imperials');
  });

  it('announces live updates but not the first load or a repeated payload', () => {
    expect(liveAnnouncement(null, base)).toBe('');
    expect(liveAnnouncement(base, base)).toBe('');
    const next = { ...base, currentLosingStreak: 5, updatedAt: '2026-12-16T11:00:00.000Z' };
    expect(liveAnnouncement(base, next)).toBe('Loss: Hanoi Harbour 2–0 Man Dan FC. 5 defeats in a row. 9th in the table.');
  });
});

describe('live state merging', () => {
  it('keeps the newest summary when REST and Pusher arrive out of order', () => {
    const older = { ...base, updatedAt: '2026-12-16T09:00:00.000Z' };
    expect(newerSummary(null, older)).toBe(older);
    expect(newerSummary(base, older)).toBe(base);
    expect(newerSummary(older, base)).toBe(base);
  });

  it('dedupes reactions by _id and keeps newest first', () => {
    const a = reaction('a', '2026-12-16T10:00:00.000Z');
    const b = reaction('b', '2026-12-16T11:00:00.000Z');
    const list = mergeReaction(mergeReaction([], a), b);
    expect(list.map((r) => r._id)).toEqual(['b', 'a']);
    expect(mergeReaction(list, a)).toHaveLength(2);
  });

  it('hides reactions after their 24 hours even before the TTL monitor deletes them', () => {
    const now = Date.parse('2026-12-16T12:00:00.000Z');
    const list = [reaction('old', '2026-12-15T11:00:00.000Z', '2026-12-16T11:00:00.000Z'), reaction('new', '2026-12-16T11:59:00.000Z')];
    expect(activeReactions(list, now).map((r) => r._id)).toEqual(['new']);
    expect(timeAgo('2026-12-16T11:59:40.000Z', now)).toBe('just now');
    expect(timeAgo('2026-12-16T09:00:00.000Z', now)).toBe('3 h ago');
  });

  it('rejects a malformed live payload', () => {
    expect(TrackerSummarySchema.safeParse({ ...base, currentLosingStreak: -1 }).success).toBe(false);
    expect(TrackerSummarySchema.safeParse({ ...base, standings: [] }).success).toBe(false);
  });
});
