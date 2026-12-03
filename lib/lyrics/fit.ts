// Does a chart's BPM fit the recording the lyrics were timed against? Pure: numbers only.
//
// Synced lyrics give each line a time in seconds. With the chart's BPM and time signature a time
// becomes a bar, and singers start lines at phrase starts: the start of a bar row or two bars in.
// With the right tempo (and the chart laid out like the record), most lines land near those
// spots and the last line ends inside the chart. With a wrong tempo the lines drift across the
// bars and pile up past the end. A small start offset is allowed (silence or a count-in before
// bar 0 of the chart, or a shorter intro on the record).
//
// The Both view times words only when this says yes; otherwise it shows the chart, then the
// words, so nothing is ever put over the wrong chord (owner's decision, 2026-12-02).
import { beatsPerBar, type ChartView } from "../chart";
import type { LyricLine } from "./match";
import { barRows, playOrder, type BarRow } from "./place";

export interface Fit {
  ok: boolean;
  bpm: number;
  offset: number; // bars of recording before the chart's bar 0 (negative: the record starts later)
  score: number; // share of timed lines that start near a phrase start (0..1)
  reason: "fits" | "no-bpm" | "untimed" | "too-few-lines" | "too-long" | "off-grid" | "no-bars";
}

/** How near (in bars) a line must start to a phrase start to count. */
export const NEAR = 0.35;
/** Share of lines that must start near a phrase start. Tried on 49 real charts with a BPM
 *  (2026-12-02): right tempos scored 0.60–0.88, tempos 10–20% off scored 0.38–0.64 (one 0.78),
 *  so 0.65 keeps nearly every wrong one out; a miss only means the safe chart-then-words view. */
export const MIN_SCORE = 0.65;
/** Double or half a looked-up tempo must fit more clearly than that before it's used. */
export const MIN_SCORE_ALT = 0.75;
/** Fewest timed lines to judge by. */
export const MIN_LINES = 4;
/** Lyrics may run this many bars past the chart's end before the tempo is called wrong. */
export const OVERRUN = 2;
const OFFSETS: number[] = [];
for (let o = -2; o <= 4 + 1e-9; o += 0.125) OFFSETS.push(Math.round(o * 1000) / 1000);

export function tempoFit(view: ChartView, lines: readonly LyricLine[], bpm: number | null = view.meta.bpm, rows: BarRow[] = barRows(view)): Fit {
  const none = (reason: Fit["reason"]): Fit => ({ ok: false, bpm: bpm ?? 0, offset: 0, score: 0, reason });
  if (!bpm || bpm <= 0) return none("no-bpm");
  const times = lines.flatMap((l) => (l.t !== null ? [l.t] : []));
  if (!times.length) return none("untimed");
  if (times.length < MIN_LINES) return none("too-few-lines");
  const { order } = playOrder(view, rows);
  if (!order.length) return none("no-bars");

  // Phrase starts: each row's start and every second bar inside it, in play order.
  const spots: number[] = [];
  let total = 0;
  for (const k of order) {
    for (let b = 0; b < rows[k].bars; b += 2) spots.push(total + b);
    total += rows[k].bars;
  }
  spots.push(total);
  const near = (x: number) => {
    let lo = 0;
    let hi = spots.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (spots[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    const d = Math.min(Math.abs(spots[lo] - x), lo > 0 ? Math.abs(x - spots[lo - 1]) : Infinity);
    return d <= NEAR;
  };

  const barSec = (beatsPerBar(view.meta.time) * 60) / bpm;
  const bars = times.map((t) => t / barSec);
  let best: Fit = none("too-long");
  for (const o of OFFSETS) {
    const at = bars.map((b) => b - o);
    if (at[at.length - 1] > total + OVERRUN) continue;
    const score = at.filter((x) => x >= -NEAR && near(x)).length / at.length;
    if (best.reason === "too-long" || score > best.score + 1e-9 || (Math.abs(score - best.score) < 1e-9 && Math.abs(o) < Math.abs(best.offset))) {
      best = { ok: false, bpm, offset: o, score, reason: "off-grid" };
    }
  }
  if (best.reason === "too-long") return best;
  return best.score >= MIN_SCORE ? { ...best, ok: true, reason: "fits" } : best;
}

/** The script's pick among a looked-up tempo and its double and half (BPM sites often list
 *  one of those): the one that fits best, or null when none fits. */
export function bestTempo(view: ChartView, lines: readonly LyricLine[], bpm: number): Fit | null {
  const tries = [bpm, bpm * 2, bpm / 2].map(Math.round).filter((b) => b >= 40 && b <= 300);
  const own = Math.round(bpm);
  const fits = tries.map((b) => tempoFit(view, lines, b)).filter((f) => f.ok && (f.bpm === own || f.score >= MIN_SCORE_ALT));
  // The tempo as listed wins whenever it fits; double or half only when it doesn't.
  fits.sort((a, b) => Number(b.bpm === own) - Number(a.bpm === own) || b.score - a.score);
  return fits[0] ?? null;
}
