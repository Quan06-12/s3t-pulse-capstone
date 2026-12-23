import { pusher } from './pusher.js';

// Public channel per dossier. Counts are public data, so no private/presence channel is needed.
export function dossierChannel(slug: string): string {
  return `dossier-${slug}`;
}

export const SIGNATURE_EVENT = 'signature-count';

// Fire-and-forget broadcast after a committed write. A Pusher outage must not fail the request
// (the signature is already saved), so errors are logged as name + message only (rule W11).
export function broadcastSignatureCount(slug: string, signatureCount: number): void {
  pusher.trigger(dossierChannel(slug), SIGNATURE_EVENT, { slug, signatureCount }).catch((err: unknown) => {
    const e = err instanceof Error ? err : new Error(String(err));
    console.error(`[pusher] trigger failed: ${e.name}: ${e.message}`);
  });
}