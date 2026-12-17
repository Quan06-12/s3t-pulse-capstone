import { z } from 'zod';

// Dossier ids in URLs are short lowercase slugs ("case-001"). Anything else is rejected before a
// request is made, so /dossier/<script> or a 2 kB path never reaches the API.
export const DossierIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid dossier id')
  .max(64, 'Invalid dossier id');
