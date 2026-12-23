import { describe, expect, it } from 'vitest';
import { ReelSchema, parseReelFilters } from '../lib/reelsApi';
import { badgeState, calcZoneDelta } from '../lib/telemetry';

describe('telemetry HUD rules', () => {
  it('maps fps to the badge thresholds (59.4 / 55)', () => {
    expect(badgeState(60)).toBe('NOMINAL');
    expect(badgeState(59.4)).toBe('NOMINAL');
    expect(badgeState(57.2)).toBe('MARGINAL');
    expect(badgeState(55)).toBe('MARGINAL');
    expect(badgeState(52.4)).toBe('DESYNC');
  });

  it('computes the recoil delta against the zone baseline', () => {
    expect(calcZoneDelta(15.1, 'SEA')).toBe(0.9);
    expect(calcZoneDelta(13.8, 'VN')).toBe(-0.2);
    expect(calcZoneDelta(16.3, 'KR')).toBe(2.7);
  });
});

describe('reel filters and schema', () => {
  it('keeps only known filter values from the URL', () => {
    expect(parseReelFilters(new URLSearchParams('player=Himass&stage=Playoffs'))).toEqual({ player: 'Himass', stage: 'Playoffs' });
    expect(parseReelFilters(new URLSearchParams('player=<script>&stage=Final'))).toEqual({ player: null, stage: null });
  });

  it('rejects a reel with an unknown stage', () => {
    const reel = {
      slug: 'a',
      title: 'A',
      playerTag: 'Himass',
      stage: 'Final',
      zone: 'VN',
      videoUrl: '/videos/a.mp4',
      recordedAt: '2026-09-23T14:00:00.000Z',
      telemetry: { fps: 60, verticalRecoilDeg: 13.8, syncOffsetMs: 0 },
    };
    expect(ReelSchema.safeParse(reel).success).toBe(false);
    expect(ReelSchema.safeParse({ ...reel, stage: 'Grand Final' }).success).toBe(true);
  });
});