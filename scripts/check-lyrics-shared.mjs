// Blocker check for shared lyric placements (lyrics views, part 2) against the real database:
// chord pins ([line, chord, word]) are saved as numbers only, and lyrics_shared() gives everyone a
// line's row or the word a chord lands on once 3 signed-in players agree (an admin counts as 3; tied choices: the latest
// wins), for the lyrics record they were made on only, without saying who placed what.
// Uses throwaway users and songs, and puts the audience setting back the way it found it.
// Run: npm run check:lyrics-shared   (needs SUPABASE_SERVICE_ROLE_KEY)
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY");
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const svc = createClient(url, serviceKey, opts);
const anon = createClient(url, anonKey, opts);

let failed = 0;
const pass = (m) => console.log("PASS", m);
const fail = (m) => {
  failed++;
  console.log("FAIL", m);
};
const ok = (r, m) => (r.error ? fail(`${m}: ${r.error.message}`) : pass(m));
const truthy = (v, m) => (v ? pass(m) : fail(m));
const refused = (r, m) => truthy(!!r.error, m);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const stamp = Date.now();
async function makeUser(tag) {
  const email = `lyrics-shared-${tag}-${stamp}@example.com`;
  const created = await svc.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  const link = await svc.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const db = createClient(url, anonKey, opts);
  const v = await db.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "magiclink" });
  if (v.error) throw v.error;
  return { id: created.data.user.id, db };
}

const REC = 4242;
const users = [];
const songs = [];
const start = (await svc.from("settings").select("value").eq("key", "lyrics_audience").single()).data?.value;
try {
  truthy(start !== undefined, `audience setting exists (now ${start})`);
  const slug = `lyrics-shared-check-${stamp}`;
  const s = await svc.from("songs").insert({ slug, title: "Lyrics Shared Check", artist: "Check", status: "published" }).select("id").single();
  if (s.error) throw s.error;
  const songId = s.data.id;
  songs.push(songId);
  const draft = await svc.from("songs").insert({ slug: `${slug}-draft`, title: "Lyrics Shared Draft", artist: "Check", status: "needs_review" }).select("id").single();
  if (draft.error) throw draft.error;
  songs.push(draft.data.id);

  const [P1, P2, P3, P4, A] = await Promise.all(["p1", "p2", "p3", "p4", "admin"].map(makeUser));
  users.push(P1, P2, P3, P4, A);
  await svc.from("profiles").update({ role: "admin" }).eq("id", A.id);
  const setAudience = async (v) => ok(await svc.from("settings").update({ value: v }).eq("key", "lyrics_audience"), `audience set to ${v} for the check`);
  let tick = Date.parse("2026-01-01T00:00:00Z");
  const save = (u, placements, wordBars) =>
    u.db.rpc("lyrics_save_mine", {
      p_song: songId,
      p_shown: true,
      p_placements: placements,
      p_lrclib_id: REC,
      p_at: new Date((tick += 60_000)).toISOString(),
      p_word_bars: wordBars,
    });
  const shared = async (db, rec = REC, sl = slug) => (await db.rpc("lyrics_shared", { p_slug: sl, p_lrclib_id: rec })).data?.[0] ?? null;

  await setAudience(2);

  // --- Word moves: numbers only, checked by the database -----------------------------------
  ok(await save(P1, [], [0, 1, 2, 0, 3, 3, 4, 0, 1]), "a player saves chord pins");
  const m = (await P1.db.rpc("lyrics_mine", { p_slug: slug })).data?.[0];
  truthy(same(m?.word_bars, [0, 1, 2, 0, 3, 3, 4, 0, 1]), "lyrics_mine gives them back");
  refused(await save(P1, [], [0, 1]), "refused: not 3 numbers per pin");
  refused(await save(P1, [], [0, 1, 64]), "refused: word past 63");
  refused(await save(P1, [], [0, 200, 1]), "refused: chord past 199");
  refused(await save(P1, [], [500, 0, 1]), "refused: line past 499");
  refused(await save(P1, [], [0, 2, 1, 0, 1, 1]), "refused: pins out of order");
  refused(await save(P1, [], [0, 1, 1, 0, 1, 2]), "refused: the same chord twice");
  refused(await save(P1, [], Array.from({ length: 3003 }, (_, i) => [Math.floor(i / 300), Math.floor(i / 3) % 100, 0][i % 3])), "refused: too many");
  ok(
    await P1.db.rpc("lyrics_save_mine", { p_song: songId, p_shown: true, p_placements: [], p_lrclib_id: REC, p_at: new Date((tick += 60_000)).toISOString() }),
    "the older call without chord pins still works",
  );
  truthy(same((await P1.db.rpc("lyrics_mine", { p_slug: slug })).data?.[0]?.word_bars, []), "and saves none");
  await P1.db.from("lyrics_song_prefs").update({ word_bars: [0, 0, 0] }).eq("song_id", songId);
  truthy(same((await svc.from("lyrics_song_prefs").select("word_bars").eq("song_id", songId).eq("user_id", P1.id).single()).data?.word_bars, []), "direct writes change nothing");

  // --- Three players agree -----------------------------------------------------------------
  const line0 = [0, 777, 0, 3]; // line 0 → label 777, 1st section with it, bar row 3
  ok(await save(P1, line0, [0, 1, 2]), "player 1 moves line 0 and puts chord 1 on word 2");
  ok(await save(P2, line0, [0, 1, 2]), "player 2 agrees");
  let sh = await shared(P1.db);
  truthy(same(sh?.placements, []) && same(sh?.word_bars, []), "two players: no shared default yet");
  ok(await save(P3, line0, [0, 1, 2]), "player 3 agrees");
  sh = await shared(P1.db);
  truthy(same(sh?.placements, line0) && same(sh?.word_bars, [0, 1, 2]), "three players: everyone gets it");
  truthy(same(Object.keys(sh ?? {}).sort(), ["placements", "word_bars"]), "only the numbers come back, never who placed them");
  sh = await shared(P1.db, REC + 1);
  truthy(same(sh?.placements, []) && same(sh?.word_bars, []), "another lyrics record starts over");

  // --- Admin counts as 3, latest of tied choices wins, then players out-vote -----------------
  ok(await save(A, [0, 777, 0, 3, 1, 777, 0, 5], [0, 1, 3]), "admin puts chord 1 on word 3 and moves line 1");
  sh = await shared(P1.db);
  truthy(same(sh?.word_bars, [0, 1, 3]), "tie (3 players vs an admin): the latest wins");
  truthy(same(sh?.placements, [0, 777, 0, 3, 1, 777, 0, 5]), "an admin's line move applies at once");
  ok(await save(P4, line0, [0, 1, 2]), "a 4th player picks word 2");
  truthy(same((await shared(P1.db))?.word_bars, [0, 1, 2]), "4 votes beat the admin's 3");

  // --- Who may ask -------------------------------------------------------------------------
  truthy((await shared(anon)) === null, "signed out, audience signed-in: nothing");
  await setAudience(3);
  truthy(same((await shared(anon))?.word_bars, [0, 1, 2]), "audience everyone: signed-out visitors get the default too");
  truthy((await shared(P1.db, REC, `${slug}-draft`)) === null, "unpublished song: nothing");
  ok(await A.db.rpc("lyrics_set_hidden", { p_song: songId, p_hidden: true }), "admin hides the song's lyrics");
  truthy((await shared(P1.db)) === null, "hidden: players get nothing");
  truthy((await shared(A.db)) !== null, "hidden: admins still do");
  ok(await A.db.rpc("lyrics_set_hidden", { p_song: songId, p_hidden: false }), "admin shows it again");
  await setAudience(0);
  truthy((await shared(P1.db)) === null, "kill switch: nothing");
} catch (e) {
  fail(`crashed: ${e.message ?? e}`);
} finally {
  if (start !== undefined) await svc.from("settings").update({ value: start }).eq("key", "lyrics_audience");
  for (const id of songs) await svc.from("songs").delete().eq("id", id);
  for (const u of users) await svc.auth.admin.deleteUser(u.id);
}
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll shared lyrics placement checks passed");
process.exit(failed ? 1 : 0);
