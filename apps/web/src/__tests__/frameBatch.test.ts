import { describe, expect, it, vi } from 'vitest';
import { createFrameBatcher } from '../lib/frameBatch';

// A fake frame clock: callbacks run only when the test says a frame has passed.
function fakeFrames() {
  const queue = new Map<number, () => void>();
  let next = 1;
  return {
    schedule: (cb: () => void) => (queue.set(next, cb), next++),
    unschedule: (id: number) => void queue.delete(id),
    tick: () => {
      const cbs = [...queue.values()];
      queue.clear();
      cbs.forEach((cb) => cb());
    },
    pending: () => queue.size,
  };
}

describe('frame batcher (INP)', () => {
  it('turns a burst of 100 events into ONE flush on the next frame', () => {
    const frames = fakeFrames();
    const flush = vi.fn();
    const batch = createFrameBatcher<number>(flush, frames.schedule, frames.unschedule);
    for (let i = 0; i < 100; i += 1) batch.push(i);
    expect(flush).not.toHaveBeenCalled();
    expect(frames.pending()).toBe(1);
    frames.tick();
    expect(flush).toHaveBeenCalledOnce();
    expect(flush.mock.calls[0]?.[0]).toHaveLength(100);
  });

  it('starts a new batch after a flush and drops the buffer on cancel', () => {
    const frames = fakeFrames();
    const flush = vi.fn();
    const batch = createFrameBatcher<string>(flush, frames.schedule, frames.unschedule);
    batch.push('a');
    frames.tick();
    batch.push('b');
    batch.cancel();
    frames.tick();
    expect(flush).toHaveBeenCalledTimes(1);
    expect(flush).toHaveBeenCalledWith(['a']);
  });
});
