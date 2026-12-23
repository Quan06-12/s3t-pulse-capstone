// HUD rules (ported from Lab 5 HW1, slide 30 contract). Pure functions: easy to unit test.
export const NOMINAL_FPS = 59.4;
export const MARGINAL_FPS = 55;

export type BadgeState = 'NOMINAL' | 'MARGINAL' | 'DESYNC';

export function badgeState(fps: number): BadgeState {
  if (fps >= NOMINAL_FPS) return 'NOMINAL';
  if (fps >= MARGINAL_FPS) return 'MARGINAL';
  return 'DESYNC';
}

// Typical vertical recoil per tournament server zone (sample baselines for the course case).
const ZONE_BASELINE_DEG: Record<string, number> = { VN: 14.0, SEA: 14.2, KR: 13.6 };

export function calcZoneDelta(verticalRecoilDeg: number, zone: string): number {
  const baseline = ZONE_BASELINE_DEG[zone] ?? 14.0;
  return Number((verticalRecoilDeg - baseline).toFixed(1));
}