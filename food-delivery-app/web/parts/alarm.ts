/** Runs something once after a while. The answer stops it. */
export type SetAlarm = (milliseconds: number, ring: () => void) => () => void;

export const setPageAlarm: SetAlarm = (milliseconds, ring) => {
  const timer = setTimeout(ring, milliseconds);
  return () => {
    clearTimeout(timer);
  };
};

/**
 * Browsers slow down the timers of pages that nobody is looking at. The staff pages keep theirs in a
 * separate background part, which is slowed down less. U6 needs this for the sound of a new order.
 */
export function createWorkerAlarm(): SetAlarm {
  const rings = new Map<number, () => void>();
  let worker: Worker | null = null;
  let last = 0;
  const useThePage = (): void => {
    // Without the background part, the page's own timers still do the work.
    worker = null;
    for (const ring of rings.values()) ring();
    rings.clear();
  };
  try {
    worker = new Worker(new URL('./alarm-worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }: MessageEvent<number>) => {
      const ring = rings.get(data);
      rings.delete(data);
      ring?.();
    });
    worker.addEventListener('error', useThePage);
  } catch {
    worker = null;
  }
  return (milliseconds, ring) => {
    if (worker === null) return setPageAlarm(milliseconds, ring);
    last += 1;
    const id = last;
    rings.set(id, ring);
    worker.postMessage({ id, milliseconds });
    return () => {
      rings.delete(id);
    };
  };
}
