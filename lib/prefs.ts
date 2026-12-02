import { useSyncExternalStore } from "react";

// Per-device settings in localStorage (and per-tab state in sessionStorage).
// Every access is wrapped: private mode or blocked storage just falls back to defaults.

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

type Area = "local" | "session";
const store = (area: Area): Storage | null => {
  try {
    return area === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
};

export function readPref(key: string, area: Area = "local"): string | null {
  try {
    return store(area)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function setPref(key: string, value: string | null, area: Area = "local") {
  try {
    const s = store(area);
    if (value === null) s?.removeItem(key);
    else s?.setItem(key, value);
  } catch {
    // ignore: storage full or blocked
  }
  notify();
}

/** Live value of a stored setting. Renders null on the server and on first hydration pass. */
export function usePref(key: string, area: Area = "local"): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readPref(key, area),
    () => null,
  );
}

export const PREF = {
  display: "bb.display", // "numbers" | "chords"
  displayAt: "bb.display.at", // ISO time the Numbers/Chords choice last changed on this device
  layout: "bb.layout", // "whole" = Full song, "scroll" = Scrolling, unset = never picked (see stageFull / pageFull)
  fullPeek: "bb.fullPeek", // sessionStorage: "1" = Full song opened over a Scrolling stage (stays across setlist songs)
  wholeMin: "bb.wholeMin", // Full song: smallest text size in px before it pages (default 24)
  lyricsPanel: "bb.lyrics.panel", // "1" = desktop lyrics side panel open with Lyrics (Q18; per player, lib/lyrics/mine.ts)
  lyricsSong: (user: string, slug: string) => `bb.lyrics.song.${user}.${slug}`, // JSON: moved lines (numbers only); its old on/off is no longer read
  // Default view: "chart" | "lyrics" | "both" (unset = "chart"; lib/lyrics/view.ts). New keys on
  // 2026-12-02 so everyone starts again on Chart; the old bb.view / bb.view.<slug> aren't read.
  view: "bb.view2",
  songView: (slug: string) => `bb.view2.${slug}`, // this song's view picked on its page (overrides the default)
  minorSymbol: "bb.minor", // "-" | "m" (default "m"): how minor numbers are drawn
  legend: "bb.legend", // "1" = symbols legend open
  font: "bb.font", // FontId
  size: "bb.size", // stage text size in px, max MAX_STAGE_SIZE; unset = auto-fit
  speed: "bb.speed", // last scroll speed 1..MAX_SPEED (lib/chart/layout.ts); higher saved values are clamped
  pulse: "bb.pulse", // "1" = beat pulse on
  stageTheme: "bb.stageTheme", // "light" | unset = dark (stage mode only)
  key: (slug: string) => `bb.key.${slug}`,
  numbering: (slug: string) => `bb.numbers.${slug}`, // "minor" | "relative"; unset = as the chart is written
  songSpeed: (slug: string) => `bb.speed.${slug}`,
  showPublic: (slug: string) => `bb.public.${slug}`, // sessionStorage: "1" = show the public chart, not my version
  flagsLater: "bb.flags.later", // sessionStorage: "1" = "Not now" on moving this phone's flags to the account
  nav: "bb.nav", // sessionStorage: [{slug,title}] list the player opened a song from
} as const;

/** Stage mode shows Full song unless the player picked Scrolling (Q17: the default for anyone
 *  who never picked). Before Q17 picking Scroll removed the setting, so it can't be told apart. */
export const stageFull = (layout: string | null) => layout !== "scroll";
/** The song page shows Full song only when the player picked it; it scrolls otherwise. */
export const pageFull = (layout: string | null) => layout === "whole";
