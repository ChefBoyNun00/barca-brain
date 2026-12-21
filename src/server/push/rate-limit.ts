export type RateLimiter = {
  /** True if this caller may go ahead; false once they have used up the window. */
  allow: (caller: string) => boolean;
  size: () => number;
};

/**
 * A simple per-caller limit kept in memory. It is per server instance, so it slows a flood down
 * rather than stopping it completely; the database cap on subscribers is the hard stop.
 */
export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
  now?: () => number;
  maxCallers?: number;
}): RateLimiter {
  const { limit, windowMs, now = Date.now, maxCallers = 10_000 } = options;
  const hits = new Map<string, number[]>();

  function forget(cutoff: number): void {
    for (const [caller, times] of hits) {
      if (times.every((time) => time <= cutoff)) hits.delete(caller);
    }
  }

  return {
    allow(caller) {
      const current = now();
      const cutoff = current - windowMs;
      if (hits.size >= maxCallers && !hits.has(caller)) {
        forget(cutoff);
        // Still full of callers inside their window: drop the oldest so memory stays bounded.
        while (hits.size >= maxCallers) {
          const oldest = hits.keys().next().value;
          if (oldest === undefined) break;
          hits.delete(oldest);
        }
      }
      const recent = (hits.get(caller) ?? []).filter((time) => time > cutoff);
      if (recent.length >= limit) {
        hits.set(caller, recent);
        return false;
      }
      hits.set(caller, [...recent, current]);
      return true;
    },
    size: () => hits.size,
  };
}
