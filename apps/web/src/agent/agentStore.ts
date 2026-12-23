import { useSyncExternalStore } from 'react';

// Agent activity log + pending consent request, shared by the tool runtime (outside React) and
// the Agent console / consent dialog (inside React) through useSyncExternalStore.

export type Outcome = 'ok' | 'rejected' | 'blocked' | 'cancelled' | 'error';

export interface AgentLogEntry {
  id: string;
  at: string;
  tool: string;
  outcome: Outcome;
  detail: string;
}

export interface ConsentRequest {
  id: string;
  tool: string;
  summary: string;
  resolve: (approved: boolean) => void;
}

interface State {
  log: AgentLogEntry[];
  consent: ConsentRequest | null;
}

const MAX_LOG = 50;
let state: State = { log: [], consent: null };
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const l of listeners) l();
}

export const agentStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => state,

  log(tool: string, outcome: Outcome, detail: string) {
    const entry: AgentLogEntry = { id: crypto.randomUUID(), at: new Date().toISOString(), tool, outcome, detail };
    set({ ...state, log: [entry, ...state.log].slice(0, MAX_LOG) });
  },

  // Shows the consent dialog and waits for the human. One request at a time: a second request
  // while one is open is refused, so an agent cannot stack dialogs to hurry a click.
  requestConsent(tool: string, summary: string): Promise<boolean> {
    if (state.consent) return Promise.resolve(false);
    return new Promise((resolve) => {
      const request: ConsentRequest = {
        id: crypto.randomUUID(),
        tool,
        summary,
        resolve: (approved) => {
          set({ ...state, consent: null });
          resolve(approved);
        },
      };
      set({ ...state, consent: request });
    });
  },

  reset() {
    state.consent?.resolve(false);
    set({ log: [], consent: null });
  },
};

export function useAgentState(): State {
  return useSyncExternalStore(agentStore.subscribe, agentStore.get, agentStore.get);
}
