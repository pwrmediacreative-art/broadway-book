// Blocker check for the tempo lookup rules (20261203160000_tempo_checks.sql): only the service
// role writes tempos, tempo_set accepts a BPM-only change and nothing else, a Verified chart stays
// Verified, undo puts the old text back, admins read the to-fix list, players and visitors don't.
// Creates throwaway users (an admin, a player) and one throwaway song "zz tempo check", then
// deletes it all.
// Run: npm run check:tempo   (needs SUPABASE_SERVICE_ROLE_KEY)
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey) throw new Error("Set the Supabase keys in .env.local");
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const svc = createClient(url, serviceKey, opts);
const anon = createClient(url, anonKey, opts);

let failed = 0;
const check = (ok, m, detail) => {
  if (!ok) failed++;
  console.log(ok ? "PASS" : "FAIL", ok || detail === undefined ? m : `${m}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
};
const blocked = (r, m) => check(!!r.error, m, "NOT blocked");
const ok = (r, m) => {
  check(!r.error, m, r.error?.message);
  return r.data;
};

const stamp = Date.now();
async function makeUser(tag, name) {
  const email = `tempo-check-${tag}-${stamp}@example.com`;
  const created = await svc.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  const link = await svc.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const db = createClient(url, anonKey, opts);
  const v = await db.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "magiclink" });
  if (v.error) throw v.error;
  await svc.from("profiles").update({ display_name: name }).eq("id", created.data.user.id);
  return { id: created.data.user.id, db };
}

const head = "{title: zz tempo check}\n{artist: Check Band}\n";
const BASE = `${head}{key: G}\n\n[V] 1 4 5 1\n`;
const WITH = `${head}{key: G} {bpm: 96}\n\n[V] 1 4 5 1\n`;
const SNEAKY = `${head}{key: G} {bpm: 96}\n\n[V] 1 4 5 5\n`;
const slug = `zz-tempo-check-${stamp}`;
const users = [];
let songId = null;
const song = async () => (await svc.from("songs").select("bpm, verified_at, verified_revision_id, current_revision_id, unverified").eq("id", songId).single()).data;
const text = async () => (await svc.from("revisions").select("chart_text").eq("id", (await song()).current_revision_id).single()).data?.chart_text;

try {
  const admin = await makeUser("admin", "Tempo Admin");
  const player = await makeUser("player", "Tempo Player");
  users.push(admin, player);
  ok(await svc.from("profiles").update({ role: "admin" }).eq("id", admin.id), "setup: admin role");

  const s = await svc.from("songs").insert({ slug, title: "zz tempo check", artist: "Check Band", status: "needs_review" }).select("id").single();
  if (s.error) throw s.error;
  songId = s.data.id;
  const r0 = await svc.from("revisions").insert({ song_id: songId, chart_text: BASE, source: "ai" }).select("id").single();
  if (r0.error) throw r0.error;
  await svc.from("songs").update({ current_revision_id: r0.data.id }).eq("id", songId);
  ok(await admin.db.rpc("review_publish", { p_song_id: songId, p_chart: BASE, p_verified: true, p_base_revision: r0.data.id }), "setup: an admin publishes it as Verified");
  check(!!(await song()).verified_at, "setup: the chart is Verified");

  const run = randomUUID();
  const setArgs = (chart, bpm = 96) => ({ p_song: songId, p_chart: chart, p_bpm: bpm, p_run: run, p_found: 96, p_score: 0.8, p_lrclib: 1, p_source: "deezer" });
  const noteArgs = { p_song: songId, p_status: "no_fit", p_chart_bpm: null, p_found: 120, p_score: 0.4, p_lrclib: 1, p_run: run, p_source: "deezer" };

  // ── who may write ──
  blocked(await anon.rpc("tempo_set", setArgs(WITH)), "a visitor can't set a tempo");
  blocked(await player.db.rpc("tempo_set", setArgs(WITH)), "a player can't set a tempo");
  blocked(await admin.db.rpc("tempo_set", setArgs(WITH)), "an admin can't call the script's tempo_set");
  blocked(await player.db.rpc("tempo_note", noteArgs), "a player can't record a tempo result");
  blocked(await player.db.rpc("tempo_undo", { p_run: run, p_dry_run: false }), "a player can't undo a run");
  blocked(await player.db.from("tempo_checks").insert({ song_id: songId, status: "fits" }), "a player can't write tempo_checks directly");

  // ── tempo_set refuses anything but the tempo ──
  blocked(await svc.rpc("tempo_set", setArgs(SNEAKY)), "tempo_set refuses a change to the bars");
  blocked(await svc.rpc("tempo_set", setArgs(WITH, 120)), "tempo_set refuses a BPM that isn't the one in the text");
  blocked(await svc.rpc("tempo_set", setArgs(BASE)), "tempo_set refuses a chart with no {bpm:}");
  blocked(await svc.rpc("tempo_note", { ...noteArgs, p_status: "added" }), "tempo_note can't claim a tempo was added");
  blocked(await svc.rpc("tempo_set", { ...setArgs(WITH), p_source: "somewhere" }), "tempo_set refuses an unknown source");
  check((await text()) === BASE, "nothing changed after the refusals");

  // ── a BPM-only change ──
  ok(await svc.rpc("tempo_set", setArgs(WITH)), "the script adds {bpm: 96}");
  let cur = await song();
  check(cur.bpm === 96 && (await text()) === WITH, "the live chart carries the tempo", cur);
  check(!!cur.verified_at && cur.verified_revision_id === cur.current_revision_id && cur.unverified === false, "a BPM-only change keeps Verified", cur);
  const vlog = (await svc.from("verification_log").select("reason").eq("song_id", songId).order("id")).data;
  check(vlog?.at(-1)?.reason?.includes("tempo"), "the history says it stayed verified for a tempo change", vlog?.at(-1));
  const rev = await svc.from("revisions").select("note").eq("id", cur.current_revision_id).single();
  check(rev.data?.note === "Tempo added from Deezer (BPM only)", "the history names the source", rev.data?.note);
  const pub = await anon.from("songs").select("bpm").eq("slug", slug).maybeSingle();
  check(pub.data?.bpm === 96, "visitors see the new tempo");

  // ── who reads the results ──
  const a1 = await anon.from("tempo_checks").select("song_id").eq("song_id", songId);
  check(!a1.data?.length, "visitors can't read tempo_checks");
  const p1 = await player.db.from("tempo_checks").select("song_id").eq("song_id", songId);
  check(!p1.data?.length, "players can't read tempo_checks");
  const ad = await admin.db.from("tempo_checks").select("status").eq("song_id", songId).single();
  check(ad.data?.status === "added", "admins read the result", ad.data);

  // ── undo ──
  const dry = ok(await svc.rpc("tempo_undo", { p_run: run, p_dry_run: true }), "undo trial run");
  check(dry?.length === 1 && dry[0].undone && (await text()) === WITH, "the trial run changes nothing", dry);
  ok(await svc.rpc("tempo_undo", { p_run: run, p_dry_run: false }), "undo for real");
  cur = await song();
  check((await text()) === BASE && cur.bpm === null, "undo puts the old text back", cur);
  check(!!cur.verified_at && cur.verified_revision_id === cur.current_revision_id, "undo keeps Verified", cur);
  const again = ok(await svc.rpc("tempo_undo", { p_run: run, p_dry_run: true }), "a second undo");
  check(again?.length === 0, "an undone run has nothing left to undo", again);

  // ── the admin list ──
  ok(await svc.rpc("tempo_note", noteArgs), "the script records a tempo that doesn't fit");
  const list = ok(await admin.db.rpc("tempo_to_fix"), "admins load the to-fix list");
  check(list?.some((r) => r.slug === slug && r.found_bpm === 120 && r.source === "deezer"), "the list shows it with the suggested tempo", list?.find((r) => r.slug === slug));
  const pl = await player.db.rpc("tempo_to_fix");
  check(!pl.data?.length, "players get an empty list", pl.data?.length);
  blocked(await anon.rpc("tempo_to_fix"), "visitors can't call the list");
} catch (e) {
  failed++;
  console.log("FAIL (crashed)", e.message ?? e);
} finally {
  if (songId) {
    const d = await svc.from("songs").delete().eq("id", songId);
    if (d.error) console.log(`CLEANUP FAILED: delete song ${slug} by hand (${d.error.message})`);
  }
  for (const u of users) {
    const d = await svc.auth.admin.deleteUser(u.id);
    if (d.error) console.log(`CLEANUP FAILED: delete user ${u.id}`);
  }
  console.log("cleanup done");
}
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll tempo checks passed");
process.exit(failed ? 1 : 0);
