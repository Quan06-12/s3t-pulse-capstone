// Tool results: a short text summary for the model + the same data as structuredContent
// (validated by the tool's outputSchema).
export function ok<T extends Record<string, unknown>>(summary: string, data: T) {
  return { content: [{ type: 'text' as const, text: `${summary}\n${JSON.stringify(data, null, 2)}` }], structuredContent: data };
}

// Expected failures (refused path, origin not allowed, no match) go back to the model as tool errors,
// so the agent can read the reason instead of the server crashing.
export function fail(err: unknown) {
  return { content: [{ type: 'text' as const, text: err instanceof Error ? err.message : String(err) }], isError: true };
}