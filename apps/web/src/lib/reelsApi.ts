import { z } from 'zod';
import { getJson } from './http';

// Same enums as apps/api/src/models/Reel.ts.
export const PLAYERS = ['Himass', 'TanVuu'] as const;
export const STAGES = ['Qualifier', 'Group Stage', 'Playoffs', 'Grand Final'] as const;
export const ZONES = ['VN', 'SEA', 'KR'] as const;

export const ReelSchema = z.object({
  slug: z.string(),
  title: z.string(),
  playerTag: z.enum(PLAYERS),
  stage: z.enum(STAGES),
  zone: z.enum(ZONES),
  videoUrl: z.string().min(1),
  recordedAt: z.iso.datetime(),
  telemetry: z.object({
    fps: z.number().min(0),
    verticalRecoilDeg: z.number().min(0),
    syncOffsetMs: z.number(),
  }),
});

export type Reel = z.infer<typeof ReelSchema>;

const ReelListSchema = z.object({ items: z.array(ReelSchema) });

// All reels once; the page filters them during render (no refetch per filter change).
export async function fetchReels(signal: AbortSignal): Promise<Reel[]> {
  const res = await getJson('/api/reels', ReelListSchema, signal);
  return res.items;
}

// URL filter values -> typed filter, ignoring anything that is not a known enum value.
export function parseReelFilters(params: URLSearchParams): {
  player: (typeof PLAYERS)[number] | null;
  stage: (typeof STAGES)[number] | null;
} {
  const player = z.enum(PLAYERS).safeParse(params.get('player'));
  const stage = z.enum(STAGES).safeParse(params.get('stage'));
  return { player: player.success ? player.data : null, stage: stage.success ? stage.data : null };
}