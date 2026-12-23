import { useEffect } from 'react';
import { fetchDossier, signDossier } from '../lib/dossierApi';
import { getIdToken } from '../lib/firebase';
import { fetchReels } from '../lib/reelsApi';
import { fetchTracker, postReaction } from '../lib/trackerApi';
import { agentStore } from './agentStore';
import { createTools } from './tools';
import { getModelContext, registerTools } from './webmcp';

// Registers the S3T Pulse WebMCP tools once for the whole app (mounted in the shell) and removes
// them on unmount. Without a WebMCP runtime (most browsers today) nothing happens and the human
// UI is unaffected.
export function useWebMcpTools(): void {
  useEffect(() => {
    const { mc } = getModelContext();
    if (!mc) return;
    return registerTools(
      mc,
      createTools({
        fetchReels,
        fetchDossier,
        fetchTracker,
        signDossier,
        postReaction,
        getIdToken,
        requestConsent: agentStore.requestConsent,
        log: agentStore.log,
        newId: () => crypto.randomUUID(),
      }),
    );
  }, []);
}
