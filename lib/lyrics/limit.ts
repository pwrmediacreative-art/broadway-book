// Per-visitor limit for /api/lyrics: at most LIMIT requests in WINDOW_MS per key (the signed-in
// player's id, else the visitor's address). Enough for a setlist's songs saved for offline at
// once, not enough to copy the provider's catalog through us. Kept in the server's memory, so
// each server instance counts on its own (FIX_LATER: a shared store if that's ever not enough).

export const LIMIT = 120;
export const WINDOW_MS = 10 * 60 * 1000;
const MAX_KEYS = 5000;

const hits = new Map<string, number[]>();

/** Count one request for `key`. false = over the limit (nothing counted). */
export function allow(key: string, now = Date.now(), limit = LIMIT, windowMs = WINDOW_MS): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.delete(key); // re-insert: Map order = least recently used first
  hits.set(key, recent);
  if (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value!);
  return true;
}

/** Seconds until `key` may ask again (0 = now). */
export function retryAfter(key: string, now = Date.now(), limit = LIMIT, windowMs = WINDOW_MS): number {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length < limit) return 0;
  return Math.max(1, Math.ceil((recent[recent.length - limit] + windowMs - now) / 1000));
}

export const resetLimits = () => hits.clear();
