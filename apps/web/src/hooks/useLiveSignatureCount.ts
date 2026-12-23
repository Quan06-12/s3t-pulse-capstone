import { useEffect } from 'react';
import { SignatureCountEventSchema } from '../lib/dossierApi';
import { createFrameBatcher } from '../lib/frameBatch';
import { subscribe } from '../lib/realtime';

// Listens on "dossier-<slug>" for new signature counts and passes them on after a Zod check.
// The returned cleanup unbinds the handler when the page unmounts or the slug changes.
// A burst of events is folded into one update per frame, keeping the highest count (counts only grow).
export function useLiveSignatureCount(slug: string, onCount: (count: number) => void): void {
  useEffect(() => {
    const batch = createFrameBatcher<number>((counts) => onCount(Math.max(...counts)));
    const unsubscribe = subscribe(`dossier-${slug}`, 'signature-count', (raw) => {
      const parsed = SignatureCountEventSchema.safeParse(raw);
      if (parsed.success && parsed.data.slug === slug) batch.push(parsed.data.signatureCount);
    });
    return () => {
      unsubscribe();
      batch.cancel();
    };
  }, [slug, onCount]);
}