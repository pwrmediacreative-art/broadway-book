// Where each lyric line sits under the chart (Q18). Pure: no network, no storage.
//
// A "bar row" is one drawn line of bars (lib/chart/layout layoutRow, 4 bars a line). It is
// named by its section's label (hashed: "C", "V2"), which section with that label it is (the
// 2nd "C" = 1) and which bar row inside that section, so a player's placement survives edits
// elsewhere in the chart. Only these numbers and the line number are ever saved, never text.
import { beatsPerBar, layoutRow, type ChartView } from "../chart";
import { MAX_LINES, type LyricLine } from "./match";

export interface RowRef {
  h: number; // labelHash of the section label, repeat count removed
  n: number; // which section with that label (0 = first)
  r: number; // bar row inside that section (0 = first)
}
export interface BarRow {
  key: string; // "section.row" (rowKey), what Chart draws lyrics under
  section: number;
  ref: RowRef;
  bars: number;
}
export interface Placed {
  line: number; // the line's number in the lyrics
  text: string;
  moved: boolean; // the player put it here ("Adjust lyrics")
  bars: string[]; // its words split over the row's bars (words over bars), one entry per bar
}

// Upper bounds the database checks too (lyrics_song_prefs.placements).
export const MAX_NTH = 49;
export const MAX_ROW = 199;
export const MAX_LABELS = 64; // different section labels in one song's placements

export const rowKey = (section: number, row: number) => `${section}.${row}`;
const baseLabel = (label: string) => label.replace(/ x\d+$/, "");

/** 32-bit FNV-1a of a section label, as a signed integer (what the database stores). */
export function labelHash(label: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}

/** Every bar row of the chart in reading order. */
export function barRows(view: ChartView): BarRow[] {
  const seen = new Map<number, number>();
  const out: BarRow[] = [];
  view.sections.forEach((s, i) => {
    const h = labelHash(baseLabel(s.label));
    const n = seen.get(h) ?? 0;
    seen.set(h, n + 1);
    let r = 0;
    for (const row of s.rows) {
      for (const line of layoutRow(row)) {
        if (!line.bars.length) continue;
        out.push({ key: rowKey(i, r), section: i, ref: { h, n, r }, bars: line.bars.length });
        r++;
      }
    }
  });
  return out;
}

export const sameRef = (a: RowRef, b: RowRef) => a.h === b.h && a.n === b.n && a.r === b.r;
export const findRow = (rows: BarRow[], ref: RowRef) => rows.findIndex((x) => sameRef(x.ref, ref));

/**
 * The bar row each line goes under when the player hasn't moved it (index into barRows, -1 when
 * the chart has no bars). Rows are walked in play order, a section once per pass ([C x2] twice).
 * Synced lyrics + the chart's BPM and time signature: a line's time picks its bar (when the
 * lyrics run past the chart as written, the times are squeezed to fit). Plain lyrics, or no
 * BPM: lines are spread evenly over the rows.
 */
export function autoPlace(view: ChartView, lines: LyricLine[], rows: BarRow[] = barRows(view)): number[] {
  return autoSpots(view, lines, rows).map((s) => s.row);
}

/** Where a line lands: its bar row (index into barRows, -1 = none) and, inside that row, the
 *  stretch of bars it is sung over (bar offsets, 0..row bars). Untimed lines cover the row. */
export interface Spot {
  row: number;
  from: number;
  to: number;
}

/** autoPlace with the bar stretch each line covers (for words over bars). */
export function autoSpots(view: ChartView, lines: LyricLine[], rows: BarRow[] = barRows(view)): Spot[] {
  if (!rows.length) return lines.map(() => ({ row: -1, from: 0, to: 0 }));
  const order: number[] = [];
  view.sections.forEach((s, i) => {
    const own = rows.flatMap((x, k) => (x.section === i ? [k] : []));
    for (let p = 0; p < Math.max(1, s.repeat); p++) order.push(...own);
  });
  const bpm = view.meta.bpm;
  if (bpm && lines.some((l) => l.t !== null)) {
    const barSec = (beatsPerBar(view.meta.time) * 60) / bpm;
    const starts: number[] = [];
    let total = 0;
    for (const k of order) {
      starts.push(total);
      total += rows[k].bars;
    }
    let last = 0;
    const at = lines.map((l) => (l.t !== null ? (last = Math.max(0, l.t) / barSec) : last));
    const end = Math.max(0, ...at);
    const squeeze = end >= total ? total / (end + 1) : 1;
    const pos = at.map((b) => b * squeeze);
    const slot = pos.map((bar) => {
      let k = 0;
      while (k + 1 < starts.length && starts[k + 1] <= bar) k++;
      return k;
    });
    return pos.map((bar, i) => {
      const k = slot[i];
      const bars = rows[order[k]].bars;
      const from = Math.min(bars, Math.max(0, bar - starts[k]));
      // Sung until the next line starts, when that is still in this pass of the row.
      let j = i + 1;
      while (j < pos.length && pos[j] <= bar) j++;
      const to = j < pos.length && slot[j] === k ? Math.min(bars, pos[j] - starts[k]) : bars;
      return { row: order[k], from, to: Math.max(to, Math.min(bars, from + 0.5)) };
    });
  }
  return lines.map((_, i) => {
    const row = order[Math.min(order.length - 1, Math.floor((i * order.length) / lines.length))];
    return { row, from: 0, to: rows[row].bars };
  });
}

/** Rough syllable count (vowel groups, a silent final e dropped), at least 1. */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 1;
  return Math.max(1, w.replace(/e$/, "").match(/[aeiouy]+/g)?.length ?? 0);
}

/** A line's words split over `bars` bars, sung from bar offset `from` to `to`: syllables are
 *  spread evenly over that stretch and each word goes in the bar it starts in (where a chord sheet puts the chord over it). */
export function wordsOverBars(text: string, bars: number, from = 0, to = bars): string[] {
  if (bars <= 0) return [];
  const out: string[][] = Array.from({ length: bars }, () => []);
  const words = text.split(/\s+/).filter(Boolean);
  const syl = words.map(syllables);
  const total = syl.reduce((a, b) => a + b, 0);
  const span = Math.max(0, to - from);
  let before = 0;
  words.forEach((w, i) => {
    const start = before / total;
    before += syl[i];
    out[Math.min(bars - 1, Math.max(0, Math.floor(from + start * span)))].push(w);
  });
  return out.map((ws) => ws.join(" "));
}

/**
 * Lines grouped under their bar rows (by rowKey), in line order, so a [C x2] row shows its
 * first-pass line, then its second. A moved line stays where the player put it while that bar
 * row still exists; when an edit removed the row, it goes back to its automatic place.
 */
export function placeLines(view: ChartView, lines: LyricLine[], moved: ReadonlyMap<number, RowRef>): Map<string, Placed[]> {
  const rows = barRows(view);
  const auto = autoSpots(view, lines, rows);
  const out = new Map<string, Placed[]>();
  lines.forEach((l, i) => {
    const m = moved.get(i);
    const at = m ? findRow(rows, m) : -1;
    const k = at >= 0 ? at : auto[i].row;
    if (k < 0) return;
    const n = rows[k].bars;
    const list = out.get(rows[k].key) ?? [];
    const bars = at >= 0 ? wordsOverBars(l.text, n) : wordsOverBars(l.text, n, auto[i].from, auto[i].to);
    list.push({ line: i, text: l.text, moved: at >= 0, bars });
    out.set(rows[k].key, list);
  });
  for (const list of out.values()) list.sort((a, b) => a.line - b.line);
  return out;
}

/** The bar row `d` rows up (-1) or down (+1) from rowKey `key`, or null at either end. */
export function stepRow(rows: BarRow[], key: string, d: -1 | 1): BarRow | null {
  const i = rows.findIndex((x) => x.key === key);
  return i < 0 ? null : (rows[i + d] ?? null);
}

/** Saved form: a flat list of integers, 4 per moved line: line, label hash, nth, bar row. */
export function encodePlacements(moved: ReadonlyMap<number, RowRef>): number[] {
  const labels = new Set<number>();
  return [...moved.entries()]
    .filter(([line, r]) => Number.isInteger(line) && line >= 0 && line < MAX_LINES && r.n >= 0 && r.n <= MAX_NTH && r.r >= 0 && r.r <= MAX_ROW)
    .sort((a, b) => a[0] - b[0])
    .filter(([, r]) => (labels.has(r.h | 0) || labels.size < MAX_LABELS ? (labels.add(r.h | 0), true) : false))
    .flatMap(([line, r]) => [line, r.h | 0, r.n, r.r]);
}

export function decodePlacements(flat: readonly number[] | null | undefined): Map<number, RowRef> {
  const out = new Map<number, RowRef>();
  if (!Array.isArray(flat)) return out;
  for (let i = 0; i + 3 < flat.length; i += 4) {
    const [line, h, n, r] = flat.slice(i, i + 4);
    if ([line, h, n, r].every(Number.isInteger)) out.set(line, { h, n, r });
  }
  return out;
}
