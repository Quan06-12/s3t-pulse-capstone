import { Schema, Types, model, type InferSchemaType } from 'mongoose';

// Post-match fan reaction story (ported from Lab 6 HW3). Lives for 24 hours, then MongoDB's TTL monitor deletes it.
export const REACTION_LIFETIME_MS = 24 * 60 * 60 * 1000;
export const MOODS = ['furious', 'heartbroken', 'hopeful', 'sarcastic'] as const;

const ReactionSchema = new Schema(
  {
    matchId: { type: Types.ObjectId, ref: 'Match', required: true },
    authorUid: { type: String, required: true },
    username: { type: String, required: true, trim: true, maxlength: 60 },
    mood: { type: String, required: true, enum: MOODS },
    text: { type: String, required: true, trim: true, maxlength: 140 },
    clientRequestId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

ReactionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
ReactionSchema.index({ createdAt: -1 });
ReactionSchema.index({ clientRequestId: 1 }, { unique: true });

export type ReactionDoc = InferSchemaType<typeof ReactionSchema>;
export const Reaction = model('Reaction', ReactionSchema);
