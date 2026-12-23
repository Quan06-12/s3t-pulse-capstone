import { Schema, model, type InferSchemaType } from 'mongoose';

// One case dossier of Track A. The slug is the public URL id ("case-001"); _id never leaves the API.
const dossierSchema = new Schema(
  {
    // URL id, same format as the web's DossierIdSchema
    slug: { type: String, required: true, unique: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 64 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    summary: { type: String, required: true, maxlength: 2000 },
    // Petition counter: only ever changed with an atomic $inc (step 3), never read-modify-write
    signatureCount: { type: Number, default: 0, min: 0 },
    // Cloudinary secure_url of the cover image (step 5); optional
    coverUrl: { type: String },
  },
  { timestamps: true },
);

export type Dossier = InferSchemaType<typeof dossierSchema>;
export const DossierModel = model('Dossier', dossierSchema);