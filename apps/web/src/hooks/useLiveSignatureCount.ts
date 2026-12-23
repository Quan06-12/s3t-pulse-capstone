import { useEffect } from 'react';
import { SignatureCountEventSchema } from '../lib/dossierApi';
import { subscribe } from '../lib/realtime';

// Listens on "dossier-<slug>" for new signature counts and passes them on after a Zod check.
// The returned cleanup unbinds the handler when the page unmounts or the slug changes.
export function useLiveSignatureCount(slug: string, onCount: (count: number) => void): void {
  useEffect(() => {
    return subscribe(`dossier-${slug}`, 'signature-count', (raw) => {
      const parsed = SignatureCountEventSchema.safeParse(raw);
      if (parsed.success && parsed.data.slug === slug) onCount(parsed.data.signatureCount);
    });
  }, [slug, onCount]);
}