// GET /api/lyrics?slug=…            lyrics for one song, live from the lyrics provider
// GET /api/lyrics?slug=…&candidates=1  admins: other matches to pick from
// The database decides who may see lyrics (lyrics_song / lyrics_allowed, from the /admin
// audience setting). Nothing is stored or cached here: responses are private + no-store,
// and never indexed.
import { NextResponse } from "next/server";
import { allow, retryAfter } from "@/lib/lyrics/limit";
import { findLyrics, lyricsCandidates } from "@/lib/lyrics/provider";
import { sessionClient } from "@/lib/supabase/session";

const HEADERS = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" };
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: HEADERS });

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") ?? "";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return reply({ status: "none" }, 400);

  const db = await sessionClient();
  // Per-visitor limit: the signed-in player, else their address (lib/lyrics/limit.ts).
  const { data: claims } = await db.auth.getClaims();
  const who = (claims?.claims?.sub as string | undefined) ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (!allow(who)) {
    return NextResponse.json({ status: "error" }, { status: 429, headers: { ...HEADERS, "Retry-After": String(retryAfter(who)) } });
  }
  const { data, error } = await db.rpc("lyrics_song", { p_slug: slug });
  if (error) return reply({ status: "error" }, 500);
  const song = (data as { song_id: string; title: string; artist: string | null; hidden: boolean; lrclib_id: number | null; admin: boolean }[] | null)?.[0];
  if (!song) {
    const { data: allowed } = await db.rpc("lyrics_allowed");
    return reply(allowed ? { status: "none", admin: false } : { status: "off" });
  }
  // Song id and pick are for the admin tools only. A song an admin hid reads as "no lyrics"
  // for everyone else, the same answer as a song LRCLIB doesn't have (lyrics_song already
  // leaves it out for them; this keeps it so if that ever changes).
  const base = song.admin ? { admin: true, songId: song.song_id, pinned: song.lrclib_id } : { admin: false };
  if (song.hidden && !song.admin) return reply({ status: "none", ...base });
  if (url.searchParams.get("candidates") === "1") {
    if (!song.admin) return reply({ status: "off" }, 403);
    try {
      return reply({ status: "candidates", ...base, candidates: await lyricsCandidates(song.title, song.artist) });
    } catch {
      return reply({ status: "error", ...base }, 502);
    }
  }
  if (song.hidden) return reply({ status: "hidden", ...base });
  try {
    const found = await findLyrics(song.title, song.artist, song.lrclib_id);
    if (!found) return reply({ status: "none", ...base });
    // Everyone's agreed placements for this record (numbers only; lyrics_shared). Sent with the
    // words so the phone's offline copy has them too. A failure just means no shared default.
    const { data: agreed } = await db.rpc("lyrics_shared", { p_slug: slug, p_lrclib_id: found.source.id });
    const row = (agreed as { placements: number[] | null; word_bars: number[] | null }[] | null)?.[0];
    const shared = { placements: row?.placements ?? [], chordWords: row?.word_bars ?? [] };
    return reply({ status: "ok", ...base, ...found, shared });
  } catch {
    return reply({ status: "error", ...base }, 502);
  }
}
