// Tempo lookup: give charts a BPM that fits their recording, so chords line up over lyrics
// (rules: 20261203160000_tempo_checks.sql, the fit check: lib/lyrics/fit.ts).
//
//   npm run tempo                          trial run: what it would do, changes nothing
//   npm run tempo -- --apply               write the results (prints a run id for undo)
//   npm run tempo -- --undo --run <id>     trial run of taking that run's BPMs out again
//   npm run tempo -- --undo --run <id> --apply
//   options: --limit <n>  check at most n songs   --song <slug>  one song   --all  check again
//            songs already checked (default: only songs never checked or changed since)
//
// For each published chart: fetch its synced lyrics (LRCLIB, kept in memory only, never stored),
// then
//   * the chart's BPM fits the lyric timing          -> "fits"
//   * no BPM on the chart: look it up (GetSongBPM, else Deezer: lib/tempo/lookup.ts), try it
//     (and double / half);
//       fits -> written into the chart's {bpm:} line ("added"; a Verified chart stays Verified)
//       no fit -> "no_fit" (admin list), unknown song -> "not_found"
//   * a BPM that doesn't fit: never replaced by the script -> "no_fit" with the looked-up tempo
//     as a suggestion (admin list; owner's decision: play safe, tell admins)
//   * no timed lyrics -> "no_timing"
// Needs SUPABASE_SERVICE_ROLE_KEY in .env.local (server only). GETSONGBPM_API_KEY is optional:
// without it (or while GetSongBPM is down) tempos come from Deezer alone.
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { buildView, parseChart } from "../lib/chart";
import { bestTempo, tempoFit } from "../lib/lyrics/fit";
import { findLyrics } from "../lib/lyrics/provider";
import { setBpm } from "../lib/tempo/chart";
import { findTempo, getSongBpmSkipped, type TempoSource } from "../lib/tempo/lookup";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const apply = flag("--apply");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

type Status = "fits" | "added" | "no_fit" | "not_found" | "no_timing" | "skipped" | "error";
interface Song {
  id: string;
  slug: string;
  title: string;
  artist: string | null;
  bpm: number | null;
  updated_at: string;
  current: { chart_text: string } | null;
}

async function songs(): Promise<Song[]> {
  const out: Song[] = [];
  for (let from = 0; ; from += 500) {
    let q = db
      .from("songs")
      .select("id, slug, title, artist, bpm, updated_at, current:revisions!songs_current_revision_fk(chart_text)")
      .eq("status", "published")
      .eq("is_example", false)
      .order("title")
      .range(from, from + 499);
    const s = opt("--song");
    if (s) q = q.eq("slug", s);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...(data as unknown as Song[]));
    if ((data ?? []).length < 500) break;
  }
  if (flag("--all") || opt("--song")) return out;
  const checked = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("tempo_checks").select("song_id, checked_at").range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) checked.set(r.song_id, r.checked_at);
    if ((data ?? []).length < 1000) break;
  }
  return out.filter((s) => !checked.has(s.id) || checked.get(s.id)! < s.updated_at);
}

async function pins(): Promise<Map<string, number>> {
  const { data, error } = await db.from("lyrics_picks").select("song_id, lrclib_id");
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.song_id, r.lrclib_id]));
}

async function note(s: Song, status: Exclude<Status, "added" | "error">, found: number | null, score: number | null, lrclib: number | null, run: string, source: TempoSource | null = null) {
  if (!apply) return;
  const { error } = await db.rpc("tempo_note", {
    p_song: s.id,
    p_status: status,
    p_chart_bpm: s.bpm,
    p_found: found,
    p_score: score,
    p_lrclib: lrclib,
    p_run: run,
    p_source: source,
  });
  if (error) throw error;
}

async function check(s: Song, pinned: number | undefined, run: string): Promise<{ status: Status; detail: string }> {
  const text = s.current?.chart_text;
  if (!text) return { status: "skipped", detail: "no chart" };
  let view;
  try {
    view = buildView(parseChart(text).doc);
  } catch {
    await note(s, "skipped", null, null, null, run);
    return { status: "skipped", detail: "chart doesn't parse" };
  }
  const found = await findLyrics(s.title, s.artist, pinned ?? null);
  const lines = found?.lines ?? [];
  const lrclib = found?.source.id ?? null;
  if (!lines.some((l) => l.t !== null)) {
    await note(s, "no_timing", null, null, lrclib, run);
    return { status: "no_timing", detail: found ? "plain lyrics only" : "no lyrics" };
  }
  const own = view.meta.bpm ? tempoFit(view, lines) : null;
  if (own?.ok) {
    await note(s, "fits", null, own.score, lrclib, run);
    return { status: "fits", detail: `${view.meta.bpm} (score ${own.score.toFixed(2)})` };
  }
  const look = await findTempo(s.title, s.artist);
  const from = look?.source === "deezer" ? "Deezer" : "GetSongBPM";
  if (!look) {
    const status = view.meta.bpm ? "no_fit" : "not_found";
    await note(s, status, null, own?.score ?? null, lrclib, run);
    return { status, detail: view.meta.bpm ? `chart ${view.meta.bpm} doesn't fit (${own?.reason})` : "no tempo found (GetSongBPM, Deezer)" };
  }
  const best = bestTempo(view, lines, look.bpm);
  if (view.meta.bpm || !best) {
    // Never replace a chart's own BPM: an admin decides (the looked-up tempo is the suggestion).
    await note(s, "no_fit", best?.bpm ?? look.bpm, best?.score ?? null, lrclib, run, look.source);
    return { status: "no_fit", detail: `chart ${view.meta.bpm ?? "none"}, ${from} ${look.bpm}${best ? ` fits as ${best.bpm}` : ", doesn't fit"}` };
  }
  if (best.bpm !== look.bpm) {
    // Fits only at half or double the listed tempo: players would read a misleading "81 bpm" for a
    // 162 song, so an admin decides (owner's decision, 2026-12-03).
    await note(s, "no_fit", look.bpm, best.score, lrclib, run, look.source);
    return { status: "no_fit", detail: `chart none, ${from} ${look.bpm} fits only as ${best.bpm} (half/double)` };
  }
  const next = setBpm(text, best.bpm);
  if (!next) {
    await note(s, "skipped", best.bpm, best.score, lrclib, run, look.source);
    return { status: "skipped", detail: `would add ${best.bpm}, but the chart text isn't canonical` };
  }
  if (apply) {
    const { error } = await db.rpc("tempo_set", {
      p_song: s.id,
      p_chart: next,
      p_bpm: best.bpm,
      p_run: run,
      p_found: look.bpm,
      p_score: best.score,
      p_lrclib: lrclib,
      p_source: look.source,
    });
    if (error) throw error;
  }
  return { status: "added", detail: `${best.bpm}${best.bpm !== look.bpm ? ` (${from} lists ${look.bpm})` : ` from ${from}`}, score ${best.score.toFixed(2)}` };
}

async function undo() {
  const run = opt("--run");
  if (!run) throw new Error("--undo needs --run <id> (printed by the run you want to undo)");
  const { data, error } = await db.rpc("tempo_undo", { p_run: run, p_dry_run: !apply });
  if (error) throw error;
  const rows = (data ?? []) as { song_id: string; undone: boolean }[];
  const n = rows.filter((r) => r.undone).length;
  console.log(`${apply ? "Took out" : "Would take out"} ${n} tempos; ${rows.length - n} left alone (changed since).`);
}

async function main() {
  if (flag("--undo")) return undo();
  const run = randomUUID();
  const list = (await songs()).slice(0, Number(opt("--limit") ?? Infinity));
  const picks = await pins();
  console.log(`${apply ? "Run" : "Trial run (nothing is written)"}: ${list.length} songs${getSongBpmSkipped() ? ` (${getSongBpmSkipped()}: tempos from Deezer)` : ""}`);
  const counts: Record<string, number> = {};
  for (const [i, s] of list.entries()) {
    let r: { status: Status; detail: string };
    try {
      r = await check(s, picks.get(s.id), run);
    } catch (e) {
      r = { status: "error", detail: e instanceof Error ? e.message : String(e) };
      if (/^Deezer/.test(r.detail)) {
        console.log(`Stopped: ${r.detail}`);
        break;
      }
    }
    counts[r.status] = (counts[r.status] ?? 0) + 1;
    console.log(`${String(i + 1).padStart(4)} ${r.status.padEnd(9)} ${s.slug}  ${r.detail}`);
  }
  console.log(JSON.stringify(counts));
  const skip = getSongBpmSkipped();
  if (skip && skip.startsWith("GetSongBPM")) console.log(skip);
  if (apply) console.log(`Run id (for --undo): ${run}`);
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
