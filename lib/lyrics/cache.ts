"use client";

// The phone's copy of a song's lyrics (localStorage, this device only, never our database):
// fetched live from /api/lyrics, kept for offline use, deleted when the server says the song
// has none, is hidden, or lyrics were switched off ("off" deletes every song's copy).
// Setlist songs are saved ahead of time (prefetchLyrics, from lib/offline/sync.ts) so the
// words are there on a stage with no signal.
import type { LyricLine } from "@/lib/lyrics/match";
import { readPref, setPref } from "@/lib/prefs";

export type Source = { provider: string; id: number; title: string; artist: string; album: string | null };
/** Everyone's agreed placements for this lyrics record (numbers only, lyrics_shared). */
export type Shared = { placements: number[]; chordWords: number[] };
export type Answer =
  | { status: "ok"; text: string; lines?: LyricLine[]; synced?: boolean; source: Source; admin: boolean; songId?: string; pinned?: number | null; shared?: Shared }
  | { status: "none" | "hidden"; admin?: boolean; songId?: string; pinned?: number | null }
  | { status: "off" | "error" };

const CACHE = "bb.lyrics.cache.";
const cacheKey = (slug: string) => `${CACHE}${slug}`;

/** Kill switch / audience change: drop every song's saved lyrics on this phone. */
export function clearAllCaches() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(CACHE)) localStorage.removeItem(k);
  } catch {
    // storage blocked
  }
}

export const readCache = (slug: string): Answer | null => {
  try {
    const v = JSON.parse(readPref(cacheKey(slug)) ?? "null");
    return v?.status === "ok" ? (v as Answer) : null;
  } catch {
    return null;
  }
};

/** Live from the server; the phone's copy when offline or on an error. Keeps that copy in step. */
export async function fetchLyrics(slug: string, offline: boolean): Promise<Answer | null> {
  if (offline) return readCache(slug);
  try {
    const res = await fetch(`/api/lyrics?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
    const a = (await res.json()) as Answer;
    if (a.status === "ok") setPref(cacheKey(slug), JSON.stringify(a));
    else if (a.status === "off") clearAllCaches(); // kill switch: every saved song goes
    else if (a.status !== "error") setPref(cacheKey(slug), null); // hidden / none: drop this song's copy
    return a.status === "error" ? (readCache(slug) ?? a) : a;
  } catch {
    return readCache(slug) ?? { status: "error" };
  }
}

const PREFETCH_MAX = 60; // songs per sync, well under the server's per-visitor limit
const prefetched = new Set<string>(); // once per song per page load

/** Save lyrics for these songs on the phone ahead of time (setlist songs), one at a time.
 *  Songs already saved are skipped; stops at the first "off" or error. Never throws. */
export async function prefetchLyrics(slugs: readonly string[]): Promise<number> {
  let saved = 0;
  for (const slug of slugs.slice(0, PREFETCH_MAX)) {
    if (prefetched.has(slug) || readCache(slug)) continue;
    prefetched.add(slug);
    const a = await fetchLyrics(slug, false);
    if (!a || a.status === "off" || a.status === "error") break;
    if (a.status === "ok") saved++;
  }
  return saved;
}
