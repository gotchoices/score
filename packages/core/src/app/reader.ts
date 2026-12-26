/**
 * Reads something again whenever asked, one read at a time. Requests made during a read share the next
 * one. A request resolves when a read that began after it has finished, however many more follow it.
 */
export function createReader(read: () => Promise<void>): () => Promise<void> {
  let current: Promise<void> | null = null;
  let next: Promise<void> | null = null;
  const start = (): Promise<void> => {
    const mine = read().finally(() => { if (current === mine) current = null; });
    return (current = mine);
  };
  return () => {
    if (!current) return start();
    return next ??= current.catch(() => undefined).then(() => { next = null; return start(); });
  };
}

/** Waits for some work, but not for long: for showing a result that is already saved. */
export const briefly = (work: Promise<unknown>, ms = 1500): Promise<void> =>
  Promise.race([work.then(() => undefined, () => undefined), new Promise<void>(resolve => { setTimeout(resolve, ms); })]);
