import { describe, expect, it } from 'vitest';
import { DossierIdSchema } from '../lib/dossierId';

describe('dossier id', () => {
  it('accepts lowercase slugs', () => {
    expect(DossierIdSchema.safeParse('case-001').success).toBe(true);
    expect(DossierIdSchema.safeParse('tanvuu2026').success).toBe(true);
  });

  it('rejects anything that is not a short slug', () => {
    for (const id of ['', 'Case-001', 'case--001', '-case', 'case_001', '<script>', 'a'.repeat(65), undefined]) {
      expect(DossierIdSchema.safeParse(id).success).toBe(false);
    }
  });
});
