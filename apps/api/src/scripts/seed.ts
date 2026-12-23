import { connectDb, disconnectDb } from '../db.js';
import { DossierModel } from '../models/Dossier.js';

// Dev-only seed: replaces all dossiers with a small known set (run: npm run seed -w @s3t-pulse/api).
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

try {
  await connectDb();
  await DossierModel.deleteMany({});
  await DossierModel.insertMany(dossiers);
  console.log(`[seed] inserted ${dossiers.length} dossiers`);
} catch (err) {
  // Rule W11: name + message only
  const e = err instanceof Error ? err : new Error(String(err));
  console.error(`[seed] failed: ${e.name}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}