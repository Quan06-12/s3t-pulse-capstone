import { startTransition } from 'react';

// Bonus A4 (INP): a burst of realtime events (a goal triggers dozens of reactions; a viral petition
// gets many signature-count events a second) must not become one React render per event. Events
// are buffered and flushed ONCE per animation frame, inside startTransition so a click or keypress
// that arrives meanwhile is handled first. The same pattern applies to streamed AI tokens.

export interface FrameBatcher<T> {
  push: (item: T) => void;
  /** Drops anything still buffered (call on unmount). */
  cancel: () => void;
}

type Schedule = (cb: () => void) => number;
type Unschedule = (id: number) => void;

const raf: Schedule = (cb) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : (setTimeout(cb, 16) as unknown as number));
const caf: Unschedule = (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));

export function createFrameBatcher<T>(flush: (items: T[]) => void, schedule: Schedule = raf, unschedule: Unschedule = caf): FrameBatcher<T> {
  let buffer: T[] = [];
  let frame: number | null = null;

  const run = () => {
    frame = null;
    const items = buffer;
    buffer = [];
    if (items.length > 0) startTransition(() => flush(items));
  };

  return {
    push(item) {
      buffer.push(item);
      frame ??= schedule(run);
    },
    cancel() {
      if (frame !== null) unschedule(frame);
      frame = null;
      buffer = [];
    },
  };
}
