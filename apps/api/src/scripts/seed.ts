import { randomUUID } from 'node:crypto';
import { connectDb, disconnectDb } from '../db.js';
import { FOCUS_TEAM, LEAGUE_TEAMS, trackerSummary } from '../lib/league.js';
import { demoSeason, nextFocusFixture } from '../lib/season.js';
import { toMatchResult } from '../lib/serialize.js';
import { DossierModel } from '../models/Dossier.js';
import { Match } from '../models/Match.js';
import { Reaction } from '../models/Reaction.js';
import { ReelModel } from '../models/Reel.js';
import { SignatureModel } from '../models/Signature.js';

// Dev-only seed: replaces dossiers, signatures, reels, tracker matches and fan reactions with a
// small known set (run: npm run seed -w @s3t-pulse/api). Signatures are cleared so the petition
// counters start at 0 again; the tracker gets the deterministic demo season from Lab 6 HW3.
const dossiers = [
  {
    slug: 'case-001',
    title: 'Handcam footage from the night of the incident',
    summary: 'Timeline built from three POV handcam clips, with the timestamps checked against each other.',
  },
  {
    slug: 'case-002',
    title: 'Witness statements, cross-checked',
    summary: 'Five witness statements side by side, showing where they agree and where they do not.',
  },
  {
    slug: 'case-003',
    title: 'Open questions for the review board',
    summary: 'The questions the community wants answered, each linked to the evidence that raises it.',
  },
];

// Sample telemetry for the course scenario (Lab 5 HW1); three short local H.264 clips are reused.
const day = (h: number) => new Date(Date.UTC(2026, 8, 23, h)); // 23 Sep 2026
const reels = [
  { slug: 'himass-grand-final-pov', title: 'Himass Grand Final Handcam POV', playerTag: 'Himass', stage: 'Grand Final', zone: 'VN',
    videoUrl: '/videos/sample-1.mp4', recordedAt: day(14), telemetry: { fps: 60, verticalRecoilDeg: 13.8, syncOffsetMs: 0 } },
  { slug: 'tanvuu-grand-final-spray', title: 'TanVuu Grand Final Spray Control', playerTag: 'TanVuu', stage: 'Grand Final', zone: 'VN',
    videoUrl: '/videos/sample-2.mp4', recordedAt: day(13), telemetry: { fps: 59.6, verticalRecoilDeg: 14.2, syncOffsetMs: 8 } },
  { slug: 'himass-playoffs-flick', title: 'Himass Playoffs Close-Range Flick', playerTag: 'Himass', stage: 'Playoffs', zone: 'SEA',
    videoUrl: '/videos/sample-3.mp4', recordedAt: day(9), telemetry: { fps: 57.2, verticalRecoilDeg: 15.1, syncOffsetMs: 22 } },
  { slug: 'tanvuu-playoffs-burst', title: 'TanVuu Playoffs Long-Range Burst', playerTag: 'TanVuu', stage: 'Playoffs', zone: 'SEA',
    videoUrl: '/videos/sample-1.mp4', recordedAt: day(8), telemetry: { fps: 60, verticalRecoilDeg: 13.9, syncOffsetMs: 4 } },
  { slug: 'himass-group-stage-reupload', title: 'Himass Group Stage Re-upload (frame drops)', playerTag: 'Himass', stage: 'Group Stage', zone: 'KR',
    videoUrl: '/videos/sample-2.mp4', recordedAt: day(3), telemetry: { fps: 52.4, verticalRecoilDeg: 16.3, syncOffsetMs: 61 } },
  { slug: 'tanvuu-qualifier-pov', title: 'TanVuu Qualifier Handcam POV', playerTag: 'TanVuu', stage: 'Qualifier', zone: 'VN',
    videoUrl: '/videos/sample-3.mp4', recordedAt: day(1), telemetry: { fps: 59.9, verticalRecoilDeg: 14.0, syncOffsetMs: 2 } },
];

try {
  await connectDb();
  await SignatureModel.deleteMany({});
  await DossierModel.deleteMany({});
  await DossierModel.insertMany(dossiers);
  await ReelModel.deleteMany({});
  await ReelModel.insertMany(reels);
  console.log(`[seed] inserted ${dossiers.length} dossiers and ${reels.length} reels, cleared signatures`);

  // Tracker: indexes first (unique keys + reaction TTL), then the demo season.
  await Promise.all([Match.syncIndexes(), Reaction.syncIndexes()]);
  await Promise.all([Match.deleteMany({}), Reaction.deleteMany({})]);
  const season = demoSeason(new Date());
  await Match.insertMany(season.map((m) => ({ ...m, clientRequestId: randomUUID(), createdBy: 'seed' })));
  const s = trackerSummary(LEAGUE_TEAMS, (await Match.find().lean()).map(toMatchResult));
  console.log(
    `[seed] inserted ${season.length} results: ${FOCUS_TEAM} ${s.position}/${LEAGUE_TEAMS.length}, ` +
      `losing streak ${s.currentLosingStreak}, gap to 2nd from bottom ${s.pointsGapToSecondFromBottom}`,
  );
  const next = nextFocusFixture();
  console.log(`[seed] next fixture to record live: matchday ${next.matchday}, ${next.home} vs ${next.away}`);
} catch (err) {
  // Rule W11: name + message only
  const e = err instanceof Error ? err : new Error(String(err));
  console.error(`[seed] failed: ${e.name}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}