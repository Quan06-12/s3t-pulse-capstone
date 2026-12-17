// Lab 2 keyboard navigation: two-key "g" sequences (g h = home, g r = reels, g t = tracker).
// Pure helpers, unit-tested; the hook only wires them to window keydown events.

export const SEQUENCE_TIMEOUT_MS = 1200;

export interface KeyPress {
  key: string;
  time: number;
}

// Never steal keys while the user types in a field or holds a modifier (browser shortcuts).
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

// Returns the route for "g" + key pressed within the timeout, or null.
export function matchSequence(previous: KeyPress | null, current: KeyPress, routes: Readonly<Record<string, string>>): string | null {
  if (!previous || previous.key !== 'g') return null;
  if (current.time - previous.time > SEQUENCE_TIMEOUT_MS) return null;
  return routes[current.key.toLowerCase()] ?? null;
}
