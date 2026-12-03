import "server-only";

// GetSongBPM.com client (https://getsongbpm.com/api): free, needs GETSONGBPM_API_KEY and a link
// back to GetSongBPM.com on our site (the footer in app/layout.tsx), or the key is suspended.
// Tempo data is CC BY 4.0. One request at a time with a pause; on 429 waits Retry-After once.
// [ASSUMPTION: the search result field names below follow their docs (song_id / song_title /
// tempo / artist.name); the first trial run with a real key confirms them.]
import { USER_AGENT } from "../lyrics/lrclib";
import { norm } from "../lyrics/match";

const BASE = "https://api.getsong.co";
const GAP_MS = 1000;
let last = 0;

async function get(path: string, query: Record<string, string>): Promise<unknown> {
  const key = process.env.GETSONGBPM_API_KEY;
  if (!key) throw new Error("GETSONGBPM_API_KEY is not set");
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const url = `${BASE}/${path}/?${new URLSearchParams({ api_key: key, ...query })}`;
  for (let tries = 0; tries < 2; tries++) {
    last = Date.now();
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
    if (res.status === 429 && tries === 0) {
      const s = Number(res.headers.get("retry-after")) || 30;
      await new Promise((r) => setTimeout(r, s * 1000 * (1 + Math.random() * 0.3)));
      continue;
    }
    if (res.status === 401 || res.status === 403) throw new Error(`GetSongBPM refused the key (${res.status})`);
    if (!res.ok) throw new Error(`GetSongBPM ${res.status}`);
    return res.json();
  }
  throw new Error("GetSongBPM: too many requests");
}

type Hit = { id: string | null; title: string; artist: string; tempo: number | null };

function hits(data: unknown): Hit[] {
  const list = (data as { search?: unknown })?.search;
  if (!Array.isArray(list)) return [];
  return list.map((x: Record<string, unknown>) => ({
    id: (x.song_id ?? x.id ?? null) as string | null,
    title: String(x.song_title ?? x.title ?? ""),
    artist: String((x.artist as { name?: string } | undefined)?.name ?? ""),
    tempo: Number(x.tempo) > 0 ? Math.round(Number(x.tempo)) : null,
  }));
}

/** The tempo GetSongBPM lists for this song, or null when it doesn't know it. */
export async function lookupTempo(title: string, artist: string | null): Promise<{ bpm: number; id: string | null } | null> {
  const t = norm(title);
  const a = norm(artist);
  const lookup = artist ? `song:${title} artist:${artist}` : `song:${title}`;
  const found = hits(await get("search", { type: artist ? "both" : "song", lookup }));
  const same = found.find((h) => norm(h.title) === t && (!a || norm(h.artist).includes(a) || a.includes(norm(h.artist))));
  if (!same) return null;
  if (same.tempo) return { bpm: same.tempo, id: same.id };
  if (!same.id) return null;
  const song = (await get("song", { id: same.id })) as { song?: { tempo?: string | number } };
  const bpm = Math.round(Number(song?.song?.tempo));
  return bpm > 0 ? { bpm, id: same.id } : null;
}
