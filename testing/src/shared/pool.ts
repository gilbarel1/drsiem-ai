/**
 * pool.ts
 * -------
 * Bounded async pool. Caps concurrency at `limit` in-flight tasks; preserves
 * input order on output. Calls `onProgress` after each task completes.
 */

export interface PoolProgress<T, R> {
  index: number;
  total: number;
  item: T;
  result: R;
  durationMs: number;
}

export async function runPool<T, R>(
  items: T[],
  worker: (item: T, index: number) => Promise<R>,
  limit: number,
  onProgress?: (p: PoolProgress<T, R>) => void
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const total = items.length;
  const effectiveLimit = Math.max(1, Math.min(limit, total));

  async function consume(): Promise<void> {
    while (true) {
      const i = cursor++;
      if (i >= total) return;
      const start = Date.now();
      const r = await worker(items[i], i);
      results[i] = r;
      onProgress?.({
        index: i,
        total,
        item: items[i],
        result: r,
        durationMs: Date.now() - start,
      });
    }
  }

  await Promise.all(Array.from({ length: effectiveLimit }, () => consume()));
  return results;
}
