import "server-only";

// One place the tempo script asks for a song's tempo: GetSongBPM first (when its key is set and
// it answers), then Deezer. After a few GetSongBPM failures in a row it is skipped for the rest
// of the run (its site was down on 2026-12-03), so a long run keeps going on Deezer alone.
import { deezerTempo } from "./deezer";
import { lookupTempo as getSongBpm } from "./getsongbpm";

export type TempoSource = "getsongbpm" | "deezer";
export interface Found {
  bpm: number;
  id: string | null;
  source: TempoSource;
}

const MAX_FAILS = 3;
let fails = 0;
let skipNote: string | null = null;

/** Why GetSongBPM is being skipped this run (no key, or it kept failing), or null. */
export const getSongBpmSkipped = () => (process.env.GETSONGBPM_API_KEY ? skipNote : "no GETSONGBPM_API_KEY");

export async function findTempo(title: string, artist: string | null): Promise<Found | null> {
  if (process.env.GETSONGBPM_API_KEY && fails < MAX_FAILS) {
    try {
      const r = await getSongBpm(title, artist);
      fails = 0;
      if (r) return { ...r, source: "getsongbpm" };
    } catch (e) {
      fails++;
      if (fails >= MAX_FAILS) skipNote = `GetSongBPM kept failing (${e instanceof Error ? e.message : e})`;
    }
  }
  const d = await deezerTempo(title, artist);
  return d ? { ...d, source: "deezer" } : null;
}
