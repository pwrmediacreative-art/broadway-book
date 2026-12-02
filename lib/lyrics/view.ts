"use client";

// Which view a song opens in: Chart (numbers or chords only, the default, so there is always a
// plain chart), Lyrics (words only) or Both (each lyric line with the numbers written above the
// word where the bar starts, like a chord sheet). Settings holds the player's Default view (this
// device, and the account when signed in: user_prefs.chart_view); picking a view on a song page
// keeps it for that song on this device. Full song is numbers only: it's offered only in Chart.
import { browserClient } from "@/lib/supabase/browser";
import { isOffline } from "@/lib/offline/status";
import { PREF, setPref, usePref } from "@/lib/prefs";

export type ChartMode = "chart" | "lyrics" | "both";
export const MODES: { id: ChartMode; label: string }[] = [
  { id: "chart", label: "Chart" },
  { id: "lyrics", label: "Lyrics" },
  { id: "both", label: "Both" },
];
export const DEFAULT_MODE: ChartMode = "chart";

export const asMode = (v: unknown): ChartMode | null => (v === "chart" || v === "lyrics" || v === "both" ? v : null);

/** The player's Default view (live). */
export function useDefaultMode(): ChartMode {
  return asMode(usePref(PREF.view)) ?? DEFAULT_MODE;
}

/** This song's view: picked on its page, else the Default view. */
export function useSongMode(slug: string): ChartMode {
  const own = asMode(usePref(PREF.songView(slug)));
  const def = useDefaultMode();
  return own ?? def;
}
export const setSongMode = (slug: string, m: ChartMode) => setPref(PREF.songView(slug), m);

/** Settings: change the Default view on this device and, signed in, on the account. */
export function setDefaultMode(uid: string | null, m: ChartMode) {
  setPref(PREF.view, m);
  if (uid && !isOffline()) {
    void browserClient()
      .from("user_prefs")
      .upsert({ user_id: uid, chart_view: m, updated_at: new Date().toISOString() })
      .then(() => {}, () => {});
  }
}

let synced: string | null = null;
/** Signed in: take the account's Default view (once per page load). */
export async function syncDefaultMode(uid: string) {
  if (synced === uid || isOffline()) return;
  synced = uid;
  try {
    const { data } = await browserClient().from("user_prefs").select("chart_view").eq("user_id", uid).maybeSingle();
    const m = asMode(data?.chart_view);
    if (m) setPref(PREF.view, m);
  } catch {
    synced = null;
  }
}
