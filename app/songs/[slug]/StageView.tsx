"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { clampSpeed, clampStageSize, MAX_SPEED, MAX_STAGE_SIZE, pretty, SPEEDS, suggestSpeed } from "@/lib/chart";
import { PREF, setPref, stageFull, usePref } from "@/lib/prefs";
import Chart from "./Chart";
import { btn, BpmToggle, DisplayControls, off, on } from "./controls";
import { usePickedChart } from "@/lib/personal/versions";
import { useGo, useLocalNav } from "@/lib/offline/nav";
import { FONTS, useChartState, useGesture, useSongKeys, useSongNav, type FontId, type KeyControl, type Neighbors } from "./hooks";
import { recordRecent } from "@/lib/search/recent";
import CheatSheet from "@/app/upload/CheatSheet";
import { HoldSheet, useHold, useHoldMarks, withHold, type Spot } from "./Hold";
import ReadChoice from "@/app/ReadChoice";
import { LyricsControls, LyricsPanel, useLyrics } from "./Lyrics";
import FullChart, { FULL_MIN_DEFAULT, type Pager } from "./FullChart";
import PaperHead from "./PaperHead";
import FullEdit, { useCanEdit, type EditTarget } from "./FullEdit";
import { useFullScreenPage } from "@/lib/nav/full";

const FIT_MIN = 30; // px: smallest size we shrink to so the whole chart fits without scrolling
const SCROLL_SIZE = 40; // px: size used when it can't fit and has to scroll (if the width allows)
const PAD_Y = 16; // scroller py-2
const HIDE_MS = 3500;
// Stage-only looks (app/globals.css): Dark is pure black; Light is the high-contrast paper look.
const stageLook = (light: boolean) => (light ? "bb-stage-light" : "bb-stage-dark");
const num = (s: string | null) => (s && Number.isFinite(Number(s)) ? Number(s) : null);

function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let dead = false;
    const request = async () => {
      try {
        if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
        const l = await navigator.wakeLock.request("screen");
        if (dead) l.release().catch(() => {});
        else lock = l;
      } catch {
        // not allowed or not supported: ignore
      }
    };
    request();
    const onVis = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      dead = true;
      document.removeEventListener("visibilitychange", onVis);
      lock?.release().catch(() => {});
    };
  }, []);
}

/** Setlist play mode: the parent owns the order, the session key and moving between songs. */
export interface StageSet {
  count: string; // "3 of 18"
  next: string | null; // next song's title; null on the last song
  note: string | null;
  keyCtl: KeyControl;
  go: (d: -1 | 1) => boolean; // false when there is no song that way
  onJump: () => void;
  onExit: () => void;
}

export default function StageView({
  slug,
  title,
  chartText,
  neighbors,
  set,
  mine,
  popup,
  artist,
  edit,
}: {
  slug: string;
  title: string;
  chartText: string;
  neighbors: Neighbors;
  set?: StageSet;
  /** One of the player's own uploaded charts: exits to /mine/<id>, adds Song details. */
  mine?: { id: string | null };
  /** Full song pop-up over a page (Q17): always Full song; ✕, Escape or a swipe down closes it. */
  popup?: { onClose: () => void };
  artist?: string | null;
  /** What the Edit button saves to (Full song only; no Edit without it or when signed out). */
  edit?: EditTarget;
}) {
  // The player's own version, if they have one (one tap on the chip flips to public).
  const pick = usePickedChart(slug, chartText);
  const s = useChartState(slug, pick.text, set?.keyCtl);
  const nav = useSongNav(slug, neighbors);
  useEffect(() => {
    if (!mine) recordRecent(slug);
  }, [slug, mine]);
  const router = useRouter();
  const goTo = useGo();
  const local = useLocalNav();
  const scroller = useRef<HTMLDivElement>(null);
  // Full song: the chart fits one screen in columns like a paper chart (pages below the
  // smallest size), never scrolls. Stage opens in it unless the player picked Scrolling; from
  // Scrolling, "Full song" opens it for this visit (peek, kept across a setlist's songs).
  // Words (Chart · Lyrics · Both) for library songs only, never in the Full song pop-up. Full
  // song is numbers only: a song showing Lyrics or Both opens in Scrolling instead.
  const lyr = useLyrics(slug, s.view, { enabled: !mine && !popup });
  const layout = usePref(PREF.layout);
  const peekPref = usePref(PREF.fullPeek, "session") === "1";
  const peek = !popup && !lyr.on && !stageFull(layout) && peekPref;
  const whole = !!popup || (!lyr.on && stageFull(layout)) || peek;
  const setPeek = (v: boolean) => setPref(PREF.fullPeek, v ? "1" : null, "session");
  const lyricRows = lyr.rows; // lines on/off or moved: fit the text again
  const lyricShape = lyr.on ? lyr.shape : null; // view changed: fit again too
  const isPopup = !!popup;
  const [editing, setEditing] = useState(false);
  const canEdit = useCanEdit(edit);
  const minPref = Number(usePref(PREF.wholeMin));
  const wholeMin = Number.isFinite(minPref) && minPref >= 16 && minPref <= 48 ? minPref : FULL_MIN_DEFAULT;
  const pager = useRef<Pager | null>(null);
  const chartEl = useRef<HTMLDivElement>(null);
  useWakeLock();
  useFullScreenPage(); // no tab bar / side rail on stage
  const theme = usePref(PREF.stageTheme);

  // --- text size: auto-fit unless the player set one -------------------------------------
  const savedSize = num(usePref(PREF.size));
  const manual = clampStageSize(savedSize);
  // Old devices may have saved a size above the cap (or junk): rewrite it once so it stays capped.
  useEffect(() => {
    if (savedSize !== manual) setPref(PREF.size, manual === null ? null : String(manual));
  }, [savedSize, manual]);
  const [autoSize, setAutoSize] = useState<number | null>(null);
  const [fitW, setFitW] = useState<number | null>(null); // largest size whose bars still fit the width
  const [tick, setTick] = useState(0); // bumps on resize / font load to re-measure
  // A manual size never goes past the width fit, so bars stay whole and aligned at any font.
  const fontPx = manual ? Math.min(manual, fitW ?? manual) : (autoSize ?? 32);

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let w = box.clientWidth;
    let h = box.clientHeight;
    const ro = new ResizeObserver(() => {
      if (box.clientWidth !== w || box.clientHeight !== h) {
        w = box.clientWidth;
        h = box.clientHeight;
        setTick((t) => t + 1);
      }
    });
    ro.observe(box);
    document.fonts?.ready.then(() => setTick((t) => t + 1)).catch(() => {});
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const box = scroller.current;
    const el = chartEl.current;
    if (!box || !el) return;
    const H = box.clientHeight - PAD_Y;
    const bars = () => el.querySelectorAll<HTMLElement>("[data-bar]");
    const set = (px: number) => (el.style.fontSize = `${px}px`);
    const fitsW = () => el.scrollWidth <= el.clientWidth + 1 && [...bars()].every((b) => b.scrollWidth <= b.clientWidth + 1);
    const fitsH = () => el.offsetHeight <= H;
    const search = (lo: number, hi: number, ok: () => boolean) => {
      while (hi - lo > 0.5) {
        const m = (lo + hi) / 2;
        set(m);
        if (ok()) lo = m;
        else hi = m;
      }
      return lo;
    };
    set(MAX_STAGE_SIZE);
    const wFit = fitsW() ? MAX_STAGE_SIZE : Math.floor(search(10, MAX_STAGE_SIZE, fitsW));
    setFitW(wFit);
    if (manual) {
      set(Math.min(manual, wFit));
      return;
    }
    set(wFit);
    let size = wFit;
    if (!fitsH()) {
      const hFit = search(10, wFit, fitsH);
      size = hFit >= FIT_MIN ? hFit : Math.min(wFit, SCROLL_SIZE);
    }
    size = Math.floor(size);
    set(size);
    setAutoSize(size);
  }, [manual, s.view, s.chords, s.font, tick, lyricRows, lyricShape]);

  // --- scrolling ------------------------------------------------------------------------
  const [scrollable, setScrollable] = useState(false);
  const scroll = scrollable && !whole; // auto-scroll is off in Full song
  const [suggested, setSuggested] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = scroller.current;
    const el = chartEl.current;
    if (!box || !el || !s.view) return;
    const dist = el.offsetHeight + PAD_Y - box.clientHeight;
    setScrollable(dist > 2);
    setSuggested(suggestSpeed(s.view, dist, fontPx));
  }, [fontPx, s.view, s.chords, s.font, tick, autoSize, lyricRows, lyricShape]);

  const savedSongSpeed = num(usePref(PREF.songSpeed(slug)));
  const savedDeviceSpeed = num(usePref(PREF.speed));
  const songSpeed = savedSongSpeed === null ? null : clampSpeed(savedSongSpeed);
  const deviceSpeed = savedDeviceSpeed === null ? null : clampSpeed(savedDeviceSpeed);
  // Saved speeds from before the cap: rewrite them so storage never holds more than MAX_SPEED.
  useEffect(() => {
    if (savedDeviceSpeed !== null && savedDeviceSpeed !== deviceSpeed) setPref(PREF.speed, String(deviceSpeed));
    if (savedSongSpeed !== null && savedSongSpeed !== songSpeed) setPref(PREF.songSpeed(slug), String(songSpeed));
  }, [slug, savedDeviceSpeed, deviceSpeed, savedSongSpeed, songSpeed]);
  const [speedOverride, setSpeedOverride] = useState<number | null>(null);
  // The player's own speed wins; the BPM suggestion only seeds a device that never set one.
  const speed = clampSpeed(speedOverride ?? songSpeed ?? deviceSpeed ?? suggested ?? 5);
  const setSpeed = (n: number) => {
    const v = clampSpeed(n);
    setSpeedOverride(v);
    setPref(PREF.speed, String(v));
    if (songSpeed !== null) setPref(PREF.songSpeed(slug), String(v));
  };

  // Always start paused (also covers prefers-reduced-motion). Never auto-advances songs.
  const [playing, setPlaying] = useState(false);
  const play = () => {
    if (whole) return; // nothing to scroll in Full song
    const box = scroller.current;
    if (!box || !scrollable) return;
    if (box.scrollTop >= box.scrollHeight - box.clientHeight - 1) box.scrollTop = 0;
    setPlaying(true);
  };
  useEffect(() => {
    const box = scroller.current;
    if (!playing || !box) return;
    let pos = box.scrollTop;
    let last = performance.now();
    let raf = 0;
    const pxPerSec = SPEEDS[speed - 1] * fontPx;
    const step = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000); // cap so a stalled frame never jumps far
      last = now;
      pos += pxPerSec * dt; // fractional: smooth even at very slow speeds
      const max = box.scrollHeight - box.clientHeight;
      if (pos >= max) {
        box.scrollTop = max;
        setPlaying(false); // stop at the end; never jump to the next song
        return;
      }
      box.scrollTop = pos;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, fontPx]);

  // --- controls auto-hide ------------------------------------------------------------------
  const [shown, setShown] = useState(true);
  const [panel, setPanelState] = useState(false);
  const panelRef = useRef(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const startHide = useCallback(() => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => !panelRef.current && setShown(false), HIDE_MS);
  }, []);
  const poke = useCallback(() => {
    setShown(true);
    startHide();
  }, [startHide]);
  const setPanel = (v: boolean) => {
    panelRef.current = v;
    setPanelState(v);
    poke();
  };
  useEffect(() => {
    startHide();
    return () => window.clearTimeout(hideTimer.current);
  }, [startHide]);

  // --- moving between songs ---------------------------------------------------------------
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 1500);
    return () => window.clearTimeout(t);
  }, [toast]);
  const [spot, setSpot] = useState<Spot | null>(null); // press-and-hold sheet
  const [sheet, setSheet] = useState(false); // uploaded charts: one-screen Song details
  const go = (d: -1 | 1) => {
    setSpot(null);
    if (popup) {
      // The pop-up over a song page shows one song: past its last page there is nothing more.
      setToast(d > 0 ? "Last page" : "First page");
      return;
    }
    if (set) {
      if (!set.go(d)) setToast(d > 0 ? "Last song in the set" : "First song in the set");
      return;
    }
    const t = d > 0 ? nav.next : nav.prev;
    if (t) goTo(`/songs/${t.slug}/stage`);
    else setToast(d > 0 ? "Last song in the list" : "First song in the list");
  };
  /** Full song: turn a page first; past the first/last page, change song as usual. */
  const turn = (d: -1 | 1) => {
    if (whole && pager.current?.turn(d)) {
      setSpot(null);
      return;
    }
    go(d);
  };
  const exit = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (popup) leavePopup();
    else if (set) set.onExit();
    else goTo(mine?.id ? `/mine/${mine.id}` : `/songs/${slug}`);
  };
  useEffect(() => {
    if (!set && !isPopup && nav.next && !local) router.prefetch(`/songs/${nav.next.slug}/stage`);
  }, [set, isPopup, nav.next, router, local]);

  // The pop-up has its own history entry, so a phone's back button closes it instead of
  // leaving the page. ✕ / Escape / swipe down go back through that entry (none is left over);
  // back while editing asks first when changes aren't saved.
  const closeRef = useRef(popup?.onClose);
  useEffect(() => {
    closeRef.current = popup?.onClose;
  });
  const closing = useRef(false);
  const editBackRef = useRef<(() => boolean) | null>(null);
  useEffect(() => {
    if (!isPopup) return;
    if (!history.state?.bbFullSong) history.pushState({ bbFullSong: true }, "");
    const onPop = () => {
      if (!closing.current && editBackRef.current?.()) {
        history.pushState({ bbFullSong: true }, ""); // it asked first: stay open
        return;
      }
      closing.current = false;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      closeRef.current?.();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isPopup]);
  const leavePopup = () => {
    if (closing.current) return; // already on its way out
    if (history.state?.bbFullSong) {
      closing.current = true;
      history.back(); // the popstate above closes it
    } else popup?.onClose();
  };

  // The pop-up is a dialog over the page: focus moves into it (so Space or Enter never reach
  // the button that opened it) and goes back to that button when it closes.
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isPopup) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isPopup]);

  useSongKeys(turn, (e) => {
    if (editing) return true; // the editor is open on top: keys belong to it
    if (whole && (e.key === " " || e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      turn(e.key === "ArrowUp" ? -1 : 1); // pedals mapped to Space or Up/Down turn pages too
      poke();
      return true;
    }
    if (e.key === " ") {
      e.preventDefault();
      if (playing) setPlaying(false);
      else play();
      poke();
      return true;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      setSpeed(speed + (e.key === "ArrowUp" ? 1 : -1));
      poke();
      return true;
    }
    if (e.key === "Escape") {
      if (spot) setSpot(null);
      else if (panel) setPanel(false);
      else exit();
      return true;
    }
    return false;
  });

  // Touching the chart pauses at once. A tap (no drag) plays again; a drag stays paused.
  const wasPlaying = useRef(false);
  const closedPanel = useRef(false);
  // Press and hold a chord: opens the sheet over stage mode. A hold is never a tap or a swipe.
  const hold = useHold(s.view, s.chords, setSpot);
  const marks = useHoldMarks(slug, s.view, spot);
  // Swipe down closes the pop-up (or the Full song opened over a Scrolling stage).
  const swipeCloses = isPopup || peek;
  const tapSwipe = useGesture({
    onDown: () => {
      wasPlaying.current = playing;
      closedPanel.current = panel;
      if (panel) setPanel(false);
      if (playing) setPlaying(false);
      poke();
    },
    onTap: (x) => {
      if (hold.held() || closedPanel.current) return;
      if (whole) {
        // Full song: tap the right or left edge to turn the page.
        const r = scroller.current?.getBoundingClientRect();
        if (!r || x === undefined) return;
        const f = (x - r.left) / r.width;
        if (f > 0.67) turn(1);
        else if (f < 0.33) turn(-1);
        return;
      }
      if (!wasPlaying.current) play();
    },
    onSwipe: (d) => !hold.held() && turn(d),
    onSwipeDown: swipeCloses
      ? () => {
          if (hold.held()) return;
          if (popup) exit();
          else setPeek(false);
        }
      : undefined,
  });
  const gesture = withHold(tapSwipe, hold.handlers);

  if (!s.view) {
    return (
      <div className={`fixed inset-0 z-50 grid place-items-center bg-bb-house-black p-6 text-center ${stageLook(theme === "light")}`}>
        {/* Always a way out (the pop-up covers its page; stage has no other button here). */}
        <button
          onClick={exit}
          aria-label={popup ? "Close Full song" : set ? "Exit play mode" : "Exit stage mode"}
          className="absolute left-1 top-0.5 grid size-11 place-items-center rounded-bb-control text-2xl text-bb-cue-gray active:bg-bb-case-charcoal"
        >
          ✕
        </button>
        <p className="text-xl">This chart has a format error.</p>
      </div>
    );
  }
  const view = s.view;
  const light = theme === "light";
  const blurButtons = () => {
    const a = document.activeElement;
    if (a instanceof HTMLButtonElement) a.blur(); // so Space never double-fires a focused button
  };

  const quiet = "h-11 shrink-0 rounded-bb-control px-2 text-sm font-bold active:bg-bb-case-charcoal";
  return (
    <>
    <div
      className={`bb-stage fixed inset-0 z-50 flex flex-col bg-bb-house-black text-bb-chart-white outline-none ${stageLook(light)}`}
      onPointerDownCapture={poke}
      ref={dialogRef}
      tabIndex={popup ? -1 : undefined}
      role={popup ? "dialog" : undefined}
      aria-modal={popup ? true : undefined}
      aria-label={popup ? `Full song: ${title}` : undefined}
    >
      {!popup && <ReadChoice />}
      {/* The pop-up sits over the song page, which draws the side panel. */}
      {!popup && <LyricsPanel lyr={lyr} />}
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-bb-rule-gray/60 pl-1 pr-2 text-base">
        <button
          onClick={exit}
          aria-label={popup ? "Close Full song" : set ? "Exit play mode" : "Exit stage mode"}
          className="grid size-11 shrink-0 place-items-center rounded-bb-control text-2xl text-bb-cue-gray active:bg-bb-case-charcoal"
        >
          ✕
        </button>
        {/* Full song: the paper header under this bar carries the title and key. */}
        <div className={`flex flex-1 items-baseline gap-1 ${whole ? "min-w-0" : "min-w-20"}`}>
          {!whole && (
            <>
              <b className="truncate">{title}</b>
              {view.keyShort && <span className="shrink-0 whitespace-nowrap text-bb-cue-gray">· {pretty(view.keyShort)}</span>}
            </>
          )}
        </div>
        {pick.mine && (
          <button
            onClick={() => pick.setShowPublic(pick.usingMine)}
            aria-label={pick.usingMine ? "Showing your version. Tap to view the public version" : "Showing the public version. Tap to view yours"}
            className={`h-11 min-w-11 shrink-0 self-center rounded-bb-control px-1 text-sm font-bold active:bg-bb-case-charcoal ${pick.usingMine ? "text-bb-downbeat-amber" : "text-bb-cue-gray"}`}
          >
            {pick.usingMine ? "Yours" : "Public"}
          </button>
        )}
        <LyricsControls lyr={lyr} />
        <BpmToggle s={s} className="shrink-0 text-sm text-bb-cue-gray" />
        {whole && canEdit && (
          <button onClick={() => setEditing(true)} className={`${quiet} text-bb-chart-white`}>
            Edit
          </button>
        )}
        {!popup && !lyr.on && (peek || !whole) && (
          <button onClick={() => setPeek(!peek)} aria-pressed={peek} className={`${quiet} text-bb-chart-white`}>
            {peek ? "Scrolling" : "Full song"}
          </button>
        )}
        {mine && (
          <button onClick={() => setSheet(true)} className="h-11 shrink-0 rounded-bb-control px-2 text-sm font-bold text-bb-downbeat-amber active:bg-bb-case-charcoal">
            Song details
          </button>
        )}
        {set ? (
          <>
            <button onClick={set.onJump} aria-label="Jump to a song in the set" className="grid size-11 shrink-0 place-items-center rounded-bb-control text-bb-cue-gray active:bg-bb-case-charcoal">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
              </svg>
            </button>
          </>
        ) : (
          nav.next &&
          !popup && (
            <button onClick={() => go(1)} className="h-11 min-w-0 max-w-[36%] shrink truncate text-right text-sm text-bb-cue-gray">
              Next: <span className="text-bb-chart-white">{nav.next.title}</span> ›
            </button>
          )
        )}
      </header>
      {set && (
        <button onClick={() => go(1)} className="flex h-11 shrink-0 items-center gap-2 border-b border-bb-rule-gray/60 px-3 text-left text-base text-bb-cue-gray active:bg-bb-case-charcoal">
          <span className="shrink-0 font-bold tabular-nums text-bb-chart-white">{set.count}</span>
          <span aria-hidden>·</span>
          {set.next ? (
            <span className="min-w-0 truncate">
              Next: <span className="font-semibold text-bb-chart-white">{set.next}</span> ›
            </span>
          ) : (
            <span className="font-semibold text-bb-chart-white">Last song</span>
          )}
        </button>
      )}
      {set?.note && <p className="shrink-0 truncate border-b border-bb-downbeat-amber/40 bg-bb-downbeat-amber/15 px-4 py-1.5 text-xl font-bold text-bb-downbeat-amber">{set.note}</p>}

      <div
        ref={scroller}
        {...gesture}
        onWheel={() => playing && setPlaying(false)}
        className={`relative min-h-0 flex-1 ${swipeCloses ? "touch-none" : "touch-pan-y"} select-none overflow-x-hidden overscroll-contain py-2 pl-[max(var(--bb-space-6),env(safe-area-inset-left))] pr-[max(var(--bb-space-6),env(safe-area-inset-right))] ${whole ? "overflow-y-hidden" : "overflow-y-auto"}`}
      >
        {whole ? (
          <FullChart
            view={view}
            chords={s.chords}
            fontFamily={FONTS[s.font].css}
            fontWeight={FONTS[s.font].weight}
            hold={marks}
            minPx={wholeMin}
            next={popup ? null : set ? (set.next ?? null) : (nav.next?.title ?? null)}
            pagerRef={pager}
            head={<PaperHead view={view} title={title} artist={artist} fontFamily={FONTS[s.font].css} className="mb-3" />}
          />
        ) : (
          <>
            <Chart rootRef={chartEl} view={view} chords={s.chords} fontFamily={FONTS[s.font].css} fontWeight={FONTS[s.font].weight} style={{ fontSize: fontPx }} hold={marks} lyrics={lyr.chart} />
            {scroll && <div className="h-32" aria-hidden />}
          </>
        )}
      </div>

      {spot && <HoldSheet slug={slug} spot={spot} onMine={pick.usingMine} onClose={() => setSpot(null)} onSwipe={(d) => turn(d)} />}

      {toast && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-20 text-center">
          <span className="bb-panel inline-block border border-bb-rule-gray px-4 py-2 text-lg">{toast}</span>
        </div>
      )}

      <div
        onClick={blurButtons}
        className={`absolute inset-x-0 bottom-0 z-10 transition-opacity duration-150 ease-out ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        {panel && (
          <div className="bb-panel mx-2 mb-2 max-h-[65dvh] overflow-y-auto border border-bb-rule-gray p-4">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <DisplayControls s={s} layout={popup || lyr.on ? false : { full: whole, onPick: () => setPeek(false) }} />
            </div>
            {whole ? (
              <p className="mb-4 text-base text-bb-cue-gray">Full song sizes the text to fit the screen. Change the smallest size in Settings.</p>
            ) : (
            <>
            <div className="mb-1 flex items-center justify-between text-lg">
              <label htmlFor="stage-size">Text size</label>
              <span className="text-bb-cue-gray">{manual ? `${fontPx}px` : `Auto · ${fontPx}px`}</span>
            </div>
            <div className="mb-4 flex items-center gap-2">
              <input
                id="stage-size"
                type="range"
                min={16}
                max={Math.min(fitW ?? MAX_STAGE_SIZE, MAX_STAGE_SIZE)}
                step={1}
                value={fontPx}
                onChange={(e) => setPref(PREF.size, e.target.value)}
                className="h-11 min-w-0 flex-1 accent-bb-downbeat-amber"
              />
              <button className={`${btn} ${manual ? on : off} shrink-0 text-base`} onClick={() => setPref(PREF.size, null)} disabled={!manual}>
                {manual ? "Reset" : "Auto"}
              </button>
            </div>
            </>
            )}
            <p className="mb-1 text-lg">Font</p>
            <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Font">
              {(Object.keys(FONTS) as FontId[]).map((f) => (
                <button
                  key={f}
                  onClick={() => s.setFont(f)}
                  aria-pressed={s.font === f}
                  className={`${btn} px-1 ${s.font === f ? on : off}`}
                  style={{ fontFamily: FONTS[f].css, fontWeight: FONTS[f].weight }}
                >
                  {FONTS[f].label}
                </button>
              ))}
            </div>
            <p className="mb-1 text-lg">Screen</p>
            <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Screen">
              {(["dark", "light"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setPref(PREF.stageTheme, t === "light" ? "light" : null)}
                  aria-pressed={light === (t === "light")}
                  className={`${btn} ${light === (t === "light") ? on : off}`}
                >
                  {t === "light" ? "Light" : "Dark"}
                </button>
              ))}
            </div>
            <button className={`${btn} ${off} w-full`} onClick={() => setPanel(false)}>
              Done
            </button>
          </div>
        )}

        <div
          className={`flex flex-col gap-1 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 ${
            scroll || panel ? "border-t border-bb-rule-gray bg-bb-stage-black" : "pointer-events-none [&_button]:pointer-events-auto"
          }`}
        >
          <div className="flex items-center gap-1.5">
            {scroll && (
              <>
                <button
                  onClick={() => (playing ? setPlaying(false) : play())}
                  aria-label={playing ? "Pause scrolling" : "Play scrolling"}
                  className="bb-btn bb-btn-primary h-12 w-14 shrink-0 px-0 text-2xl font-normal"
                >
                  {playing ? "❚❚" : "▶"}
                </button>
                <button onClick={() => setSpeed(speed - 1)} aria-label="Slower" className={`${btn} ${off} shrink-0 px-0 text-2xl`}>
                  −
                </button>
                <span className="w-9 shrink-0 text-center text-2xl font-bold tabular-nums" aria-live="polite" aria-label={`Speed ${speed}`}>
                  {speed}
                </span>
                <button onClick={() => setSpeed(speed + 1)} aria-label="Faster" className={`${btn} ${off} shrink-0 px-0 text-2xl`}>
                  +
                </button>
                <button
                  onClick={() => setPref(PREF.songSpeed(slug), songSpeed === null ? String(speed) : null)}
                  aria-pressed={songSpeed !== null}
                  title="Remember this speed for this song"
                  className={`bb-btn h-12 min-w-11 shrink px-2 text-sm font-semibold leading-tight ${songSpeed !== null ? on : off}`}
                >
                  {songSpeed !== null ? "Song ✓" : "Save song"}
                </button>
              </>
            )}
            <button
              onClick={() => setPanel(!panel)}
              aria-expanded={panel}
              aria-label="Text size, font and display"
              className={`${btn} ${panel ? on : off} ml-auto shrink-0 px-3`}
            >
              Aa
            </button>
          </div>
          {scroll && (
            <div className="flex items-center gap-2">
              <label htmlFor="stage-speed" className="text-sm text-bb-cue-gray">
                Speed
              </label>
              <input
                id="stage-speed"
                type="range"
                min={1}
                max={MAX_SPEED}
                step={1}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="h-11 min-w-0 flex-1 accent-bb-downbeat-amber"
              />
              {suggested && suggested !== speed && (
                <button onClick={() => setSpeed(suggested)} className="h-11 shrink-0 rounded-bb-control px-2 text-sm text-bb-cue-gray underline active:bg-bb-case-charcoal">
                  Suggested {suggested}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {mine && sheet && (
        <div role="dialog" aria-label="Song details" className="fixed inset-0 z-[60] flex flex-col bg-bb-house-black text-bb-chart-white">
          <header className="flex h-12 shrink-0 items-center gap-2 border-b border-bb-rule-gray/60 pl-1 pr-2">
            <button onClick={() => setSheet(false)} aria-label="Close song details" className="grid size-11 shrink-0 place-items-center rounded-bb-control text-2xl text-bb-cue-gray active:bg-bb-case-charcoal">
              ✕
            </button>
            <b className="truncate text-lg">{title}</b>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <CheatSheet
              big
              text={pick.text}
              onJump={whole ? undefined : (part) => {
                setSheet(false);
                requestAnimationFrame(() => scroller.current?.querySelectorAll("[data-section]")[part]?.scrollIntoView({ block: "start" }));
              }}
              header={
                <p className="text-2xl text-bb-cue-gray">
                  {[view.keyShort && pretty(view.keyShort), view.meta.bpm && `${view.meta.bpm} bpm`, view.meta.time].filter(Boolean).join(" · ")}
                </p>
              }
            />
          </div>
        </div>
      )}
    </div>
    {editing && edit && (
      <FullEdit
        target={edit}
        slug={slug}
        text={pick.text}
        publicText={chartText}
        onClose={() => setEditing(false)}
        backRef={popup ? editBackRef : undefined}
        onLeave={popup ? leavePopup : undefined}
        onSaved={(msg) => {
          setEditing(false);
          setToast(msg);
          if (edit.kind !== "library") router.refresh();
        }}
      />
    )}
    </>
  );
}
