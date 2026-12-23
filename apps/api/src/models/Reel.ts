import { Schema, model, type InferSchemaType } from 'mongoose';

// Evidence reels (ported from Lab 5 HW1 EvidenceReel). The enums are shared with the route's Zod
// query check, so a filter value the model cannot hold is rejected before any query runs.
export const PLAYERS = ['Himass', 'TanVuu'] as const;
export const STAGES = ['Qualifier', 'Group Stage', 'Playoffs', 'Grand Final'] as const;
export const ZONES = ['VN', 'SEA', 'KR'] as const;

// Telemetry recorded from the 60 fps handcam POV.
const telemetrySchema = new Schema(
  {
    fps: { type: Number, required: true, min: 0, max: 240 },
    verticalRecoilDeg: { type: Number, required: true, min: 0, max: 90 },
    syncOffsetMs: { type: Number, required: true, default: 0 },
  },
  { _id: false },
);

const reelSchema = new Schema(
  {
    // Public URL id, same format as dossier slugs ("himass-grand-final")
    slug: { type: String, required: true, unique: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 64 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    playerTag: { type: String, required: true, enum: PLAYERS },
    stage: { type: String, required: true, enum: STAGES },
    zone: { type: String, required: true, enum: ZONES },
    // Path under the web app's /public or a Cloudinary https URL
    videoUrl: { type: String, required: true },
    recordedAt: { type: Date, required: true },
    telemetry: { type: telemetrySchema, required: true },
  },
  { timestamps: true },
);

// Matches the filtered, newest-first list query.
reelSchema.index({ playerTag: 1, stage: 1, recordedAt: -1 });

export type Reel = InferSchemaType<typeof reelSchema>;
export const ReelModel = model('Reel', reelSchema);