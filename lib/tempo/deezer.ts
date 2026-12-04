import "server-only";

// Deezer's public API (https://developers.deezer.com/api): free, no key. A track's `bpm` comes
// from Deezer's own audio analysis and is 0 when unknown. Used when GetSongBPM has no tempo or
// is unreachable (owner's decision, 2026-12-03). Credit in the site footer (app/layout.tsx).
// Deezer allows 50 requests per 5 seconds; we stay far under with one request at a time and a
// pause. Errors come back as HTTP 200 with an `error` object (code 4 = over the quota).
import { USER_AGENT } from "../lyrics/lrclib";
import { norm } from "../lyrics/match";

const BASE = "https://api.deezer.com";
const GAP_MS = 250;
let last = 0;

async function get(path: string): Promise<Record<string, unknown>> {
  for (let tries = 0; tries < 3; tries++) {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    const res = await fetch(`${BASE}${path}`, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
    if (!res.ok) throw new Error(`Deezer ${res.status}`);
    const data = (await res.json()) as Record<string, unknown>;
    const err = data.error as { code?: number; message?: string } | undefined;
    if (err?.code === 4) {
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    if (err) throw new Error(`Deezer: ${err.message ?? "error"}`);
    return data;
  }
  throw new Error("Deezer: too many requests");
}

type Hit = { id: number; title: string; artist: string };

const squash = (x: string | null | undefined) => norm(x).replace(/ /g, "");

async function search(q: string): Promise<Hit[]> {
  const data = await get(`/search?${new URLSearchParams({ q, limit: "15" })}`);
  return (Array.isArray(data.data) ? data.data : []).map((x: Record<string, unknown>) => ({
    id: Number(x.id),
    title: String(x.title_short ?? x.title ?? ""),
    artist: String((x.artist as { name?: string } | undefined)?.name ?? ""),
  }));
}

/** The tempo Deezer lists for this song, or null when it doesn't know it. */
export async function deezerTempo(title: string, artist: string | null): Promise<{ bpm: number; id: string } | null> {
  const t = squash(title);
  const a = squash(artist);
  const same = (h: Hit) => {
    const ha = squash(h.artist);
    return squash(h.title) === t && (!a || ha === a || ha.includes(a) || a.includes(ha));
  };
  // A plain "title artist" search finds far more than Deezer's strict artist:"" track:"" form
  // (tried on 2026-12-03: "3 AM", "A Broken Wing", "17" only came back this way).
  let hits = (await search(artist ? `${title} ${artist}` : title)).filter(same);
  if (!hits.length && artist) hits = (await search(`artist:"${artist}" track:"${title}"`)).filter(same);
  // Several releases of one song (album, single, live, re-recording); many have bpm 0 (unknown):
  // the first with a tempo wins.
  for (const h of hits.slice(0, 5)) {
    const track = await get(`/track/${h.id}`);
    const bpm = Math.round(Number(track.bpm));
    if (bpm >= 20 && bpm <= 400) return { bpm, id: String(h.id) };
  }
  return null;
}
