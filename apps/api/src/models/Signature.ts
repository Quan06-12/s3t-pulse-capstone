import { Schema, model, type InferSchemaType } from 'mongoose';

// One petition signature. The unique indexes are what make signing idempotent:
//  - (dossierSlug, uid): a user can sign a dossier only once, however many times they click
//  - clientRequestId: a retried request (double click, flaky network) is recognised as the same one
const signatureSchema = new Schema(
  {
    dossierSlug: { type: String, required: true },
    uid: { type: String, required: true },
    clientRequestId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

signatureSchema.index({ dossierSlug: 1, uid: 1 }, { unique: true });
signatureSchema.index({ clientRequestId: 1 }, { unique: true });

export type Signature = InferSchemaType<typeof signatureSchema>;
export const SignatureModel = model('Signature', signatureSchema);