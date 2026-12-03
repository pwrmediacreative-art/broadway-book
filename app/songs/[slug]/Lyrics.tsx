"use client";

// Lyrics per song (Q18, on top of Q7). Each song has a small Lyrics button, shown only when the
// /admin audience includes the player (the server checks again on every request); lyrics stay
// hidden until it's tapped, and the choice is kept per song per player (lib/lyrics/mine.ts).
// The lines sit under the chart's bar rows (lib/lyrics/place.ts), so they scroll and page with
// it; "Adjust lyrics" moves lines and saves only where they sit (numbers, never the text). On
// a big screen (1280px+) the "Side panel" switch also opens the whole text beside the chart.
// The text comes live from /api/lyrics and is kept only on this device (localStorage) for
// offline use; a server answer of "off", "hidden" or "none" deletes that copy.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { setLyricsHidden, setLyricsPick } from "@/app/api/lyrics/actions";
import { OfflineNote } from "@/app/OfflineRoot";
import type { ChartView } from "@/lib/chart";
import { clearAllCaches, fetchLyrics, readCache, type Answer } from "@/lib/lyrics/cache";
import { tempoFit } from "@/lib/lyrics/fit";
import { saveMine, setPanel, syncMine, syncPanel, useMine, usePanel } from "@/lib/lyrics/mine";
import {
  barRows,
  decodeChordWords,
  decodePlacements,
  encodeChordWords,
  encodePlacements,
  findRow,
  mergePlacements,
  placeLines,
  stepRow,
  type RowRef,
} from "@/lib/lyrics/place";
import { MODES, setSongMode, syncDefaultMode, useSongMode, type ChartMode } from "@/lib/lyrics/view";
import { useNavMe } from "@/lib/nav/me";
import { rememberedUser } from "@/lib/offline/user";
import { OFFLINE_MSG, useOffline } from "@/lib/offline/status";
import { browserClient } from "@/lib/supabase/browser";
import type { ChartLyrics } from "./Chart";

type Candidate = { id: number; title: string; artist: string; album: string | null; seconds: number | null; hasLyrics: boolean };

/** Does the /admin audience include this player? null = unknown (offline or still asking). */
let allowedAsk: Promise<boolean> | null = null;
export function useLyricsAllowed(): boolean | null {
  const offline = useOffline();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    if (offline) return;
    let alive = true;
    allowedAsk ??= (async () => {
      const { data, error } = await browserClient().rpc("lyrics_allowed");
      if (error) throw error;
      return data === true;
    })();
    allowedAsk.then(
      (v) => alive && setAllowed(v),
      () => {
        allowedAsk = null;
      },
    );
    return () => {
      alive = false;
    };
  }, [offline]);
  return offline ? null : allowed;
}

const WIDE = "(min-width: 1280px)";
const noop = () => () => {};
const useWide = () =>
  useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);
/** Signed-in player's id: from the nav once it loaded, else the one remembered on this device. */
function useUid(): string | null {
  const me = useNavMe();
  const remembered = useSyncExternalStore(noop, () => rememberedUser()?.id ?? null, () => null);
  return me === undefined ? remembered : (me?.id ?? null);
}

// One request per song per page (the song page and its Full song pop-up share it).
const asked = new Map<string, Promise<Answer | null>>();
function getLyrics(slug: string, offline: boolean, fresh: boolean): Promise<Answer | null> {
  const k = `${slug}|${offline}`;
  let p = fresh ? undefined : asked.get(k);
  if (!p) {
    p = fetchLyrics(slug, offline);
    asked.set(k, p);
    void p.then((a) => {
      if (!a || a.status === "error") asked.delete(k);
    });
  }
  return p;
}

type Pins = Map<number, Map<number, number>>;
type ChordSel = { row: string; pass: number; chord: number };
type AdjustState = {
  slug: string;
  moved: Map<number, RowRef>;
  pins: Pins; // Both: line → (chord in its row → word)
  sel: number | null; // picked line (▲ ▼)
  chord: ChordSel | null; // picked chord, waiting for the word it lands on
  err: string | null;
  busy: boolean;
};
const copyPins = (p: ReadonlyMap<number, ReadonlyMap<number, number>>): Pins => new Map([...p].map(([l, m]) => [l, new Map(m)]));

/** Everything one song's lyrics need: the button, the lines under the bar rows, Adjust, the panel. */
export function useLyrics(slug: string, view: ChartView | null, { enabled = true }: { enabled?: boolean } = {}) {
  const hydrated = useHydrated();
  const allowed = useLyricsAllowed();
  const offline = useOffline();
  const wide = useWide();
  const uid = useUid();
  const mine = useMine(uid, slug);
  const mode = useSongMode(slug);
  const panelOn = usePanel();
  const [got, setGot] = useState<{ slug: string; a: Answer | null } | null>(null);
  const [nonce, setNonce] = useState(0); // bump to fetch again (admin changes)

  // The saved copy only matters offline (parsing it on every render would cost stage mode).
  const visible = enabled && hydrated && (allowed === true || (allowed === null && offline && !!readCache(slug)));
  const on = visible && mode !== "chart";

  // Signed in: the account's moved lines, Default view and side panel switch win when newer.
  useEffect(() => {
    if (visible && uid && !offline) void syncMine(uid, slug);
  }, [visible, uid, slug, offline]);
  useEffect(() => {
    if (uid && !offline) void syncDefaultMode(uid);
  }, [uid, offline]);
  useEffect(() => {
    if (visible && wide && uid && !offline) void syncPanel(uid);
  }, [visible, wide, uid, offline]);

  useEffect(() => {
    if (!on) return;
    let alive = true;
    void getLyrics(slug, offline, nonce > 0).then((a) => alive && setGot({ slug, a }));
    return () => {
      alive = false;
    };
  }, [on, slug, offline, nonce]);
  const answer = on && got?.slug === slug ? got.a : null;
  const loading = on && answer === null;
  const reload = useCallback(async () => setNonce((n) => n + 1), []);
  // The audience no longer includes this player (kill switch): drop the copy.
  useEffect(() => {
    if (allowed === false) clearAllCaches();
  }, [allowed]);

  const ok = answer?.status === "ok" ? answer : null;
  const lines = ok?.lines ?? null;
  const record = ok?.source.id ?? null;
  const rowsOfChart = useMemo(() => (view ? barRows(view) : []), [view]);
  // Words go under bars only when the chart's BPM fits the lyric timing (lib/lyrics/fit). Otherwise
  // the app can't tell which line goes where, so it shows the chart, then the words (never a guess).
  const timed = useMemo(() => !!(view && lines?.length && tempoFit(view, lines, view.meta.bpm, rowsOfChart).ok), [view, lines, rowsOfChart]);
  // Everyone's agreed placements (3 players, or an admin) under this player's own, which win.
  // Both count only for the lyrics record they were made on: another record starts over.
  const shared = ok?.shared;
  const common = useMemo(
    () => ({ moved: decodePlacements(shared?.placements), pins: decodeChordWords(shared?.chordWords) }),
    [shared],
  );
  const saved = useMemo(() => {
    const own =
      record !== null && mine.lrclib === record
        ? { moved: decodePlacements(mine.placements), pins: decodeChordWords(mine.chordWords) }
        : { moved: new Map<number, RowRef>(), pins: new Map<number, Map<number, number>>() };
    return mergePlacements(common, own);
  }, [record, mine.lrclib, mine.placements, mine.chordWords, common]);
  const [adjust, setAdjust] = useState<AdjustState | null>(null);
  const adjusting = adjust?.slug === slug && ok ? adjust : null;
  const moved = adjusting?.moved ?? saved.moved;
  const pins = adjusting?.pins ?? saved.pins;
  const rows = useMemo(
    () => (on && view && lines?.length ? placeLines(view, lines, moved) : null),
    [on, view, lines, moved],
  );

  const panel = on && wide && panelOn && answer?.status !== "off";
  // Desktop side panel: give the page (and stage mode) room so the chart never sits under it.
  useEffect(() => {
    if (!panel) return;
    document.documentElement.classList.add("bb-lyrics-open");
    return () => document.documentElement.classList.remove("bb-lyrics-open");
  }, [panel]);

  const placedRow = (line: number) => {
    for (const [k, list] of rows ?? []) if (list.some((p) => p.line === line)) return k;
    return null;
  };
  // Both: the picked chord goes on this word. Chords are numbered in their row, so the same
  // chord comes off any other line of that row and pass.
  const place = (line: number, word: number) =>
    setAdjust((a) => {
      const c = a?.chord;
      if (!a || !c) return a;
      const others = (rows?.get(c.row) ?? []).filter((p) => p.pass === c.pass).map((p) => p.line);
      const pins = copyPins(a.pins);
      for (const l of others) pins.get(l)?.delete(c.chord);
      pins.set(line, (pins.get(line) ?? new Map<number, number>()).set(c.chord, word));
      return { ...a, pins, chord: null, sel: null, err: null };
    });
  const drop = (line: number, key: string) => {
    const r = rowsOfChart.find((x) => x.key === key);
    // A moved line's chord pins belonged to its old row: it starts over in the new one.
    if (r) setAdjust((a) => {
      if (!a) return a;
      const pins = copyPins(a.pins);
      pins.delete(line);
      return { ...a, moved: new Map(a.moved).set(line, r.ref), pins, sel: line, chord: null, err: null };
    });
  };
  const edit = {
    active: !!adjusting,
    selected: adjusting?.sel ?? null,
    chord: adjusting?.chord ?? null,
    err: adjusting?.err ?? null,
    busy: adjusting?.busy ?? false,
    canAdjust: !!lines?.length && timed,
    start: () =>
      setAdjust({ slug, moved: new Map(saved.moved), pins: copyPins(saved.pins), sel: null, chord: null, err: null, busy: false }),
    pick: (line: number) => setAdjust((a) => a && { ...a, sel: a.sel === line ? null : line, chord: null }),
    pickChord: (row: string, pass: number, chord: number) =>
      setAdjust(
        (a) =>
          a && {
            ...a,
            chord: a.chord?.row === row && a.chord.pass === pass && a.chord.chord === chord ? null : { row, pass, chord },
            sel: null,
          },
      ),
    place,
    drop,
    step: (d: -1 | 1) => {
      const sel = adjusting?.sel;
      const at = sel == null ? null : placedRow(sel);
      const to = at ? stepRow(rowsOfChart, at, d) : null;
      if (sel != null && to) drop(sel, to.key);
    },
    // Back to everyone's default (automatic where nobody agreed on anything).
    reset: () => setAdjust((a) => a && { ...a, moved: new Map(common.moved), pins: copyPins(common.pins), sel: null, chord: null }),
    cancel: () => setAdjust(null),
    save: async () => {
      if (!adjusting || record === null) return;
      if (offline) return setAdjust({ ...adjusting, err: OFFLINE_MSG });
      // Keep only lines whose bar row still exists; the rest are placed automatically again.
      const kept = new Map([...adjusting.moved].filter(([, ref]) => findRow(rowsOfChart, ref) >= 0));
      setAdjust({ ...adjusting, busy: true, err: null });
      try {
        await saveMine(uid, slug, { placements: encodePlacements(kept), chordWords: encodeChordWords(adjusting.pins), lrclib: record });
        setAdjust(null);
      } catch {
        setAdjust({ ...adjusting, busy: false, err: "Couldn’t save to your account. Try again." });
      }
    },
  };

  const shape: ChartLyrics["mode"] = mode === "lyrics" ? "only" : "sheet";
  const chart: ChartLyrics | undefined = rows
    ? {
        rows,
        mode: shape,
        plain: timed ? undefined : (lines ?? []).map((l) => l.text),
        pins,
        adjust: adjusting
          ? {
              selected: adjusting.sel,
              pick: edit.pick,
              drop,
              // Both: tap a number, then the word it lands on.
              chords: shape === "sheet" ? { selected: adjusting.chord, pick: edit.pickChord, place } : undefined,
            }
          : undefined,
      }
    : undefined;

  return {
    slug,
    visible,
    on,
    mode,
    shape,
    answer,
    loading,
    offline,
    wide,
    panel,
    panelOn,
    admin: !!answer && "admin" in answer && !!answer.admin,
    rows,
    chart,
    edit,
    reload,
    setMode: (m: ChartMode) => {
      if (m === "chart") setAdjust(null);
      setSongMode(slug, m);
    },
    setPanel: (v: boolean) => setPanel(uid, v),
  };
}
export type SongLyrics = ReturnType<typeof useLyrics>;

/** Said quietly next to the view picker when words were asked for but there are none to show. */
function statusNote(l: SongLyrics): string | null {
  if (!l.on) return null;
  if (l.loading) return "Lyrics…";
  switch (l.answer?.status) {
    case "none":
      return "No lyrics found";
    case "hidden":
      return "Lyrics hidden";
    case "error":
      return "Couldn’t load lyrics";
    default:
      return null;
  }
}

/** Lyrics audience from /admin (settings are public): 0 off, 1 admins, 2 signed-in, 3 everyone. */
let audienceAsk: Promise<number> | null = null;
function useAudience(): number | null {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    audienceAsk ??= (async () => {
      const { data, error } = await browserClient().from("settings").select("value").eq("key", "lyrics_audience").maybeSingle();
      if (error) throw error;
      return Number(data?.value ?? 0);
    })();
    audienceAsk.then(
      (v) => alive && setN(v),
      () => {
        audienceAsk = null;
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  return n;
}

/** Signed out while lyrics are open to signed-in players: point the way in instead of hiding. */
function SignInForLyrics({ slug, stage }: { slug: string; stage: boolean }) {
  const uid = useUid();
  const offline = useOffline();
  const hydrated = useHydrated();
  const audience = useAudience();
  if (!hydrated || uid || offline || audience !== 2) return null;
  const href = `/login?next=${encodeURIComponent(`/songs/${slug}`)}`;
  return (
    <a
      href={href}
      className={stage ? "flex h-11 shrink-0 items-center rounded-bb-control px-2 text-sm font-bold text-bb-cue-gray active:bg-bb-case-charcoal" : "bb-btn bb-btn-secondary h-12 px-3 text-base"}
    >
      Sign in for lyrics
    </a>
  );
}

/** Chart · Lyrics · Both for this song (kept for the song on this device). */
function ViewPicker({ lyr, stage }: { lyr: SongLyrics; stage: boolean }) {
  const base = stage
    ? "h-11 shrink-0 px-2 text-sm font-bold active:bg-bb-case-charcoal"
    : "bb-btn h-12 px-3 text-base";
  return (
    <div className="flex shrink-0" role="group" aria-label="View">
      {MODES.map((m, i) => {
        const picked = lyr.mode === m.id;
        const look = stage ? (picked ? "text-bb-downbeat-amber" : "text-bb-cue-gray") : picked ? "bb-on" : "bb-btn-secondary";
        const edge = i === 0 ? "rounded-r-none" : i === MODES.length - 1 ? "rounded-l-none" : "rounded-none";
        return (
          <button key={m.id} type="button" onClick={() => lyr.setMode(m.id)} aria-pressed={picked} className={`${base} ${stage ? "rounded-bb-control" : edge} ${look}`}>
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The song's view picker (Chart · Lyrics · Both), with the "Side panel" switch on a big screen.
 * On the song page (`page`) also "Adjust lyrics" and, for admins, Hide / Pick another.
 * Signed out while lyrics are for signed-in players: "Sign in for lyrics" instead.
 */
export function LyricsControls({ lyr, page = false }: { lyr: SongLyrics; page?: boolean }) {
  const [tools, setTools] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!lyr.visible || lyr.answer?.status === "off") return <SignInForLyrics slug={lyr.slug} stage={!page} />;
  const note = statusNote(lyr);
  const showPanel = lyr.wide && lyr.on && lyr.answer?.status === "ok";
  if (!page) {
    // Stage header: same height as the other header buttons.
    const quiet = "h-11 shrink-0 rounded-bb-control px-2 text-sm font-bold active:bg-bb-case-charcoal";
    return (
      <>
        <ViewPicker lyr={lyr} stage />
        {note && <span className="shrink-0 px-1 text-sm text-bb-cue-gray">{note}</span>}
        {showPanel && (
          <button type="button" onClick={() => lyr.setPanel(!lyr.panelOn)} aria-pressed={lyr.panelOn} className={`${quiet} ${lyr.panelOn ? "text-bb-downbeat-amber" : "text-bb-cue-gray"}`}>
            Side panel
          </button>
        )}
      </>
    );
  }
  const small = "bb-btn h-12 px-3 text-base";
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <ViewPicker lyr={lyr} stage={false} />
      {note && <span className="text-base text-bb-cue-gray">{note}</span>}
      {showPanel && (
        <button type="button" onClick={() => lyr.setPanel(!lyr.panelOn)} aria-pressed={lyr.panelOn} className={`${small} ${lyr.panelOn ? "bb-on" : "bb-btn-secondary"}`}>
          Side panel
        </button>
      )}
      {lyr.on && lyr.edit.canAdjust && !lyr.edit.active && (
        <button
          type="button"
          onClick={() => {
            if (lyr.offline) return setMsg(OFFLINE_MSG);
            setMsg(null);
            lyr.edit.start();
          }}
          className={`${small} bb-btn-secondary`}
        >
          Adjust lyrics
        </button>
      )}
      {lyr.on && lyr.admin && !lyr.offline && lyr.answer && (
        <button type="button" onClick={() => setTools(!tools)} aria-expanded={tools} className={`${small} bb-btn-quiet text-bb-cue-gray`}>
          Lyrics admin
        </button>
      )}
      {msg && <p className="basis-full text-base text-bb-cue-gray">{msg}</p>}
      {tools && lyr.on && lyr.admin && !lyr.offline && lyr.answer && (
        <div className="basis-full">
          <AdminTools slug={lyr.slug} answer={lyr.answer} reload={lyr.reload} />
        </div>
      )}
    </div>
  );
}

/** "Adjust lyrics": pinned to the bottom of the screen while the player moves lines. */
export function AdjustBar({ lyr }: { lyr: SongLyrics }) {
  const e = lyr.edit;
  if (!e.active) return null;
  const icon = "bb-btn bb-btn-secondary size-12 shrink-0 p-0 text-xl";
  return (
    <div className="fixed bottom-[var(--bb-tabs-bottom,0px)] left-[var(--bb-rail,0px)] right-0 z-40 border-t border-bb-rule-gray bg-bb-house-black p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <p className="mb-2 px-1 text-base text-bb-cue-gray" aria-live="polite">
        {e.err ??
          (e.chord
            ? "Now tap the word this chord lands on."
            : e.selected != null
              ? "Move the picked line a row up or down."
              : lyr.shape === "sheet"
                ? "Tap a number, then the word it lands on. Tap a word to move its line with ▲ ▼."
                : "Drag a line to another bar row, or tap a line and move it with ▲ ▼.")}
      </p>
      <div className="flex items-center gap-2">
        <button type="button" disabled={e.selected == null} onClick={() => e.step(-1)} aria-label="Move the line up a row" className={icon}>
          ▲
        </button>
        <button type="button" disabled={e.selected == null} onClick={() => e.step(1)} aria-label="Move the line down a row" className={icon}>
          ▼
        </button>
        <button type="button" onClick={e.reset} className="bb-btn bb-btn-quiet h-12 px-2 text-base text-bb-cue-gray">
          Reset
        </button>
        <span className="flex-1" />
        <button type="button" onClick={e.cancel} className="bb-btn bb-btn-secondary h-12 px-3 text-base">
          Cancel
        </button>
        <button type="button" disabled={e.busy} onClick={() => void e.save()} className="bb-btn bb-btn-primary h-12 px-4 text-base">
          Save
        </button>
      </div>
    </div>
  );
}

/** Desktop (1280px+) side panel with the whole text, when the player switched it on. */
export function LyricsPanel({ lyr }: { lyr: SongLyrics }) {
  if (!lyr.panel) return null;
  return (
    <aside aria-label="Lyrics" className="fixed bottom-0 right-0 top-0 z-[55] flex w-[24rem] flex-col border-l border-bb-rule-gray bg-bb-house-black">
      <header className="flex h-12 shrink-0 items-center border-b border-bb-rule-gray pl-4 pr-1">
        <h2 className="flex-1 text-lg font-bold">Lyrics</h2>
        <button type="button" onClick={() => lyr.setPanel(false)} aria-label="Close the side panel" className="bb-btn bb-btn-quiet size-11 p-0 text-2xl text-bb-cue-gray">
          ✕
        </button>
      </header>
      <Body slug={lyr.slug} answer={lyr.answer} loading={lyr.loading} offline={lyr.offline} reload={lyr.reload} />
    </aside>
  );
}

type BodyProps = { slug: string; answer: Answer | null; loading: boolean; offline: boolean; reload: () => Promise<void> };

function Body({ slug, answer, loading, offline, reload }: BodyProps) {
  const admin = !!answer && "admin" in answer && !!answer.admin;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
      {loading && !answer && <p className="text-lg text-bb-cue-gray">Loading…</p>}
      {answer?.status === "ok" && (
        <>
          <p className="whitespace-pre-line text-lg leading-relaxed">{answer.text}</p>
          <p className="mt-4 text-sm text-bb-cue-gray">
            From LRCLIB (community lyrics){offline ? " · saved on this phone" : ""}: {answer.source.title} · {answer.source.artist}
          </p>
        </>
      )}
      {answer?.status === "none" && <p className="text-lg text-bb-cue-gray">No lyrics found.</p>}
      {answer?.status === "hidden" && <p className="text-lg text-bb-cue-gray">Lyrics are hidden for this song.</p>}
      {answer?.status === "error" && <p className="text-lg text-bb-cue-gray">Couldn’t load lyrics right now.</p>}
      {offline && !answer && <OfflineNote />}
      {admin && !offline && answer && <AdminTools slug={slug} answer={answer} reload={reload} />}
    </div>
  );
}

function AdminTools({ slug, answer, reload }: { slug: string; answer: Answer; reload: () => Promise<void> }) {
  const songId = "songId" in answer ? answer.songId : undefined;
  const pinned = "pinned" in answer ? (answer.pinned ?? null) : null;
  const hidden = answer.status === "hidden";
  const [list, setList] = useState<Candidate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!songId) return null;
  const act = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    setErr(null);
    const r = await fn();
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "That didn’t work.");
    setList(null);
    await reload();
  };
  const more = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/lyrics?slug=${encodeURIComponent(slug)}&candidates=1`, { cache: "no-store" });
      const a = await res.json();
      if (a.status === "candidates") setList(a.candidates as Candidate[]);
      else setErr("Couldn’t load other matches.");
    } catch {
      setErr("Couldn’t load other matches.");
    } finally {
      setBusy(false);
    }
  };
  const mmss = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "");
  return (
    <div className="mt-6 flex flex-col gap-2 border-t border-bb-rule-gray pt-3">
      <p className="text-sm text-bb-cue-gray">Admin</p>
      <button type="button" disabled={busy} onClick={() => act(() => setLyricsHidden(songId, !hidden))} className="bb-btn bb-btn-secondary h-12 px-4 text-base">
        {hidden ? "Show lyrics again" : "Hide lyrics for this song"}
      </button>
      {!hidden && (
        <button type="button" disabled={busy} onClick={more} className="bb-btn bb-btn-secondary h-12 px-4 text-base">
          Wrong lyrics? Pick another
        </button>
      )}
      {pinned && (
        <button type="button" disabled={busy} onClick={() => act(() => setLyricsPick(songId, null))} className="bb-btn bb-btn-quiet h-12 px-4 text-base">
          Back to automatic match
        </button>
      )}
      {err && <p className="bb-error text-base">{err}</p>}
      {list && (
        <ul className="flex flex-col gap-2">
          {list.length === 0 && <li className="text-base text-bb-cue-gray">No other matches.</li>}
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={busy || !c.hasLyrics}
                onClick={() => act(() => setLyricsPick(songId, c.id))}
                className="flex min-h-12 w-full flex-col items-start border border-bb-rule-gray bg-bb-case-charcoal px-3 py-2 text-left active:bg-bb-rule-gray"
              >
                <span className="text-base font-semibold">
                  {c.title} · {c.artist} {c.id === pinned ? "(picked)" : ""}
                </span>
                <span className="text-sm text-bb-cue-gray">{[c.album, mmss(c.seconds), c.hasLyrics ? null : "no lyrics"].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
