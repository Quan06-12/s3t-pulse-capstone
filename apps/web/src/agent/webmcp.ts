// WebMCP runtime access (ported from Lab 5 HW2). The current draft exposes document.modelContext;
// Chrome's early preview used navigator.modelContext, so both are checked.

export interface ToolClient {
  /** Pauses the agent and runs page UI that asks the human; resolves with the callback's result. */
  requestUserInteraction<T>(callback: () => Promise<T>): Promise<T>;
}

export interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean };
  execute(input: unknown, client: ToolClient): Promise<unknown>;
}

export interface ModelContext {
  registerTool(tool: WebMcpTool, options?: { signal?: AbortSignal }): void;
  unregisterTool?(name: string): void;
}

interface DevShim extends ModelContext {
  list(): Array<{ name: string; readOnlyHint: boolean }>;
  call(name: string, input?: unknown): Promise<unknown>;
}

declare global {
  interface Document {
    modelContext?: ModelContext;
  }
  interface Navigator {
    modelContext?: ModelContext;
  }
  interface Window {
    __webmcp?: DevShim;
  }
}

export type RuntimeKind = 'native' | 'dev-shim' | 'none';

export function getModelContext(): { mc: ModelContext | null; kind: RuntimeKind } {
  if (typeof document !== 'undefined' && document.modelContext) return { mc: document.modelContext, kind: 'native' };
  if (typeof navigator !== 'undefined' && navigator.modelContext) return { mc: navigator.modelContext, kind: 'native' };
  if (import.meta.env.DEV) return { mc: devShim(), kind: 'dev-shim' };
  return { mc: null, kind: 'none' };
}

// Registers tools and returns a cleanup that unregisters them (AbortSignal in newer drafts,
// unregisterTool in older ones).
export function registerTools(mc: ModelContext, tools: WebMcpTool[]): () => void {
  const controller = new AbortController();
  for (const tool of tools) mc.registerTool(tool, { signal: controller.signal });
  return () => {
    controller.abort();
    for (const tool of tools) {
      try {
        mc.unregisterTool?.(tool.name);
      } catch {
        // already removed through the signal
      }
    }
  };
}

// Dev-only stand-in so the tools can be exercised from the console in browsers without WebMCP:
//   await __webmcp.call('searchEvidenceReels', { player: 'Himass' })
// requestUserInteraction runs the page's own consent dialog, exactly like a real agent host.
let shim: DevShim | undefined;
function devShim(): DevShim {
  if (shim) return shim;
  const tools = new Map<string, WebMcpTool>();
  const client: ToolClient = { requestUserInteraction: (cb) => cb() };
  shim = {
    registerTool: (tool, options) => {
      tools.set(tool.name, tool);
      options?.signal?.addEventListener('abort', () => tools.delete(tool.name), { once: true });
    },
    unregisterTool: (name) => void tools.delete(name),
    list: () => [...tools.values()].map((t) => ({ name: t.name, readOnlyHint: t.annotations.readOnlyHint })),
    call: async (name, input = {}) => {
      const tool = tools.get(name);
      if (!tool) throw new Error(`Tool not registered: ${name}`);
      return tool.execute(input, client);
    },
  };
  window.__webmcp = shim;
  return shim;
}
