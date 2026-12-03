// Where each lyric line sits under the chart (Q18). Pure: no network, no storage.
//
// A "bar row" is one drawn line of bars (lib/chart/layout layoutRow, 4 bars a line). It is
// named by its section's label (hashed: "C", "V2"), which section with that label it is (the
// 2nd "C" = 1) and which bar row inside that section, so a player's placement survives edits
// elsewhere in the chart. Only these numbers and the line number are ever saved, never text.
import { beatsPerBar, layoutRow, type ChartView } from "../chart";
import { tempoFit } from "./fit";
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
  pass: number; // which time through its section it is sung (0 = first; a [C x2] has 0 and 1)
  bars: string[]; // its words split over the row's bars (words over bars), one entry per bar
  wordBar: number[]; // the bar (0 = first of the row) each word starts in, in word order (splitWords)
  wordPos: number[]; // when each word starts, in beats from the start of its row (worked out from the line, or word-timed lyrics)
}

/** Chords a player put on a word (Both view): line → (chord → word of that line). The chord is
 *  numbered in the row the line sits in: bar × 8 + its place in the bar (0 = first). Numbers only. */
export type ChordPins = ReadonlyMap<number, ReadonlyMap<number, number>>;
export const chordId = (bar: number, k: number) => bar * 8 + k;

// Upper bounds the database checks too (lyrics_song_prefs.placements).
export const MAX_NTH = 49;
export const MAX_ROW = 199;
export const MAX_LABELS = 64; // different section labels in one song's placements
// lyrics_song_prefs.word_bars holds chord pins as [line, chord 0..199, word 0..63], at most 1000.
export const MAX_CHORD = 199;
export const MAX_PIN_WORD = 63;
export const MAX_CHORD_PINS = 1000;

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
 * Synced lyrics + a chart BPM that fits the recording (lib/lyrics/fit): a line's time picks its
 * bar (when the lyrics run a little past the chart, the times are squeezed to fit). Plain
 * lyrics, no BPM, or a BPM that doesn't fit: lines are spread evenly over the rows.
 */
export function autoPlace(view: ChartView, lines: LyricLine[], rows: BarRow[] = barRows(view)): number[] {
  return autoSpots(view, lines, rows).map((s) => s.row);
}

/** Bar rows in the order they're played: a section's rows once per pass ([C x2] twice). */
export function playOrder(view: ChartView, rows: BarRow[] = barRows(view)): { order: number[]; passOf: number[] } {
  const order: number[] = [];
  const passOf: number[] = [];
  view.sections.forEach((s, i) => {
    const own = rows.flatMap((x, k) => (x.section === i ? [k] : []));
    for (let p = 0; p < Math.max(1, s.repeat); p++) {
      order.push(...own);
      passOf.push(...own.map(() => p));
    }
  });
  return { order, passOf };
}

/** Where a line lands: its bar row (index into barRows, -1 = none) and, inside that row, the
 *  stretch of bars it is sung over (bar offsets, 0..row bars). Untimed lines cover the row. */
export interface Spot {
  row: number;
  from: number;
  to: number;
  pass: number; // which time through the row's section (0 = first)
  timed: boolean; // from the line's own time (synced lyrics + BPM), not spread evenly
  words?: number[]; // word-timed lyrics: when each word starts, in bars from the row's start
}

/** autoPlace with the bar stretch each line covers (for words over bars). */
export function autoSpots(view: ChartView, lines: LyricLine[], rows: BarRow[] = barRows(view)): Spot[] {
  if (!rows.length) return lines.map(() => ({ row: -1, from: 0, to: 0, pass: 0, timed: false }));
  const { order, passOf } = playOrder(view, rows);
  const bpm = view.meta.bpm;
  // Only when the BPM fits the recording (lib/lyrics/fit): otherwise times would land in the
  // wrong rows, so the lines are spread evenly (and the Both view shows the chart, then the words).
  const fit = bpm && lines.some((l) => l.t !== null) ? tempoFit(view, lines, bpm, rows) : null;
  if (bpm && fit?.ok) {
    const barSec = (beatsPerBar(view.meta.time) * 60) / bpm;
    const starts: number[] = [];
    let total = 0;
    for (const k of order) {
      starts.push(total);
      total += rows[k].bars;
    }
    let last = 0;
    // The recording's start may sit a little before or after the chart's bar 0 (fit.offset bars).
    const at = lines.map((l) => (l.t !== null ? (last = Math.max(0, l.t / barSec - fit.offset)) : last));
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
      const w = lines[i].w;
      const words =
        w?.length === splitWords(lines[i].text).length
          ? w.map((t) => Math.min(bars, Math.max(0, (t / barSec - fit.offset) * squeeze - starts[k])))
          : undefined;
      return { row: order[k], from, to: Math.max(to, Math.min(bars, from + 0.5)), pass: passOf[k], timed: true, ...(words ? { words } : {}) };
    });
  }
  return lines.map((_, i) => {
    const k = Math.min(order.length - 1, Math.floor((i * order.length) / lines.length));
    return { row: order[k], from: 0, to: rows[order[k]].bars, pass: passOf[k], timed: false };
  });
}

/** Rough syllable count (vowel groups, a silent final e dropped), at least 1. */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 1;
  return Math.max(1, w.replace(/e$/, "").match(/[aeiouy]+/g)?.length ?? 0);
}

/** A line's words, in the order word numbers count them (word moves are saved by number). */
export const splitWords = (text: string) => text.split(/\s+/).filter(Boolean);

/** The bar each word of a line starts in, sung over `bars` bars from bar offset `from` to `to`:
 *  syllables are spread evenly over that stretch (where a chord sheet puts the chord over it). */
export function wordBarsOf(text: string, bars: number, from = 0, to = bars): number[] {
  if (bars <= 0) return [];
  const syl = splitWords(text).map(syllables);
  const total = syl.reduce((a, b) => a + b, 0);
  const span = Math.max(0, to - from);
  let before = 0;
  return syl.map((n) => {
    const start = before / total;
    before += n;
    return Math.min(bars - 1, Math.max(0, Math.floor(from + start * span)));
  });
}

/** Words grouped by bar: one string per bar ("" where nothing starts). */
export function joinByBar(text: string, wordBar: readonly number[], bars: number): string[] {
  const out: string[][] = Array.from({ length: Math.max(0, bars) }, () => []);
  splitWords(text).forEach((w, i) => out[wordBar[i]]?.push(w));
  return out.map((ws) => ws.join(" "));
}

/** A line's words split over `bars` bars (see wordBarsOf). */
export function wordsOverBars(text: string, bars: number, from = 0, to = bars): string[] {
  if (bars <= 0) return [];
  return joinByBar(text, wordBarsOf(text, bars, from, to), bars);
}

/** How long a sung syllable takes, in beats, when guessing word times (about an eighth note). */
export const SYLLABLE_BEATS = 0.5;

/**
 * When each word of a line starts, in beats from its row's start. Timed lines (synced lyrics +
 * BPM) start at their own time and are sung at about one syllable per eighth note, squeezed when
 * the next line comes sooner; untimed lines are spread evenly over their stretch.
 */
export function wordStarts(text: string, from: number, to: number, bpb: number, paced: boolean): number[] {
  const syl = splitWords(text).map(syllables);
  const total = syl.reduce((a, b) => a + b, 0);
  const span = Math.max(0, to - from) * bpb;
  const per = paced ? Math.min(SYLLABLE_BEATS, total ? span / total : 0) : total ? span / total : 0;
  let before = 0;
  return syl.map((n) => {
    const at = from * bpb + before * per;
    before += n;
    return at;
  });
}

/**
 * Lines grouped under their bar rows (by rowKey), in line order, so a [C x2] row shows its
 * first-pass line, then its second. A moved line stays where the player put it while that bar
 * row still exists; when an edit removed the row, it goes back to its automatic place.
 */
export function placeLines(view: ChartView, lines: LyricLine[], moved: ReadonlyMap<number, RowRef>): Map<string, Placed[]> {
  const rows = barRows(view);
  const bpb = beatsPerBar(view.meta.time);
  const auto = autoSpots(view, lines, rows);
  const out = new Map<string, Placed[]>();
  const lastPass = new Map<number, number>(); // section → pass of its latest line so far
  lines.forEach((l, i) => {
    const m = moved.get(i);
    const at = m ? findRow(rows, m) : -1;
    const k = at >= 0 ? at : auto[i].row;
    if (k < 0) return;
    // A moved line keeps the pass of the line before it in that section (it has no time).
    const pass = at >= 0 ? (lastPass.get(rows[k].section) ?? 0) : auto[i].pass;
    lastPass.set(rows[k].section, pass);
    const n = rows[k].bars;
    const list = out.get(rows[k].key) ?? [];
    const sp = auto[i];
    const wordPos =
      at >= 0
        ? wordStarts(l.text, 0, n, bpb, false)
        : sp.words
          ? sp.words.map((b) => b * bpb)
          : wordStarts(l.text, sp.from, sp.to, bpb, sp.timed);
    const wordBar = wordPos.map((x) => Math.min(n - 1, Math.max(0, Math.floor(x / bpb + 1e-9))));
    list.push({ line: i, text: l.text, moved: at >= 0, pass, bars: joinByBar(l.text, wordBar, n), wordBar, wordPos });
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

/** Saved form of chord pins: a flat list of integers, 3 per pin: line, chord, word, in
 *  (line, chord) order (what lyrics_song_prefs.word_bars accepts). */
export function encodeChordWords(pins: ChordPins): number[] {
  const out: number[] = [];
  for (const [line, chords] of [...pins].sort((a, b) => a[0] - b[0])) {
    if (!Number.isInteger(line) || line < 0 || line >= MAX_LINES) continue;
    for (const [c, w] of [...chords].sort((a, b) => a[0] - b[0])) {
      if (!Number.isInteger(c) || !Number.isInteger(w) || c < 0 || c > MAX_CHORD || w < 0 || w > MAX_PIN_WORD) continue;
      if (out.length >= MAX_CHORD_PINS * 3) return out;
      out.push(line, c, w);
    }
  }
  return out;
}

export function decodeChordWords(flat: readonly number[] | null | undefined): Map<number, Map<number, number>> {
  const out = new Map<number, Map<number, number>>();
  if (!Array.isArray(flat)) return out;
  for (let i = 0; i + 2 < flat.length; i += 3) {
    const [line, c, w] = flat.slice(i, i + 3);
    if (![line, c, w].every(Number.isInteger)) continue;
    const m = out.get(line) ?? new Map<number, number>();
    out.set(line, m.set(c, w));
  }
  return out;
}

/** Everyone's agreed placements under the player's own: the player's moved lines win line by
 *  line, and their chord pins win for every line they pinned any chord in. */
export function mergePlacements(
  shared: { moved: ReadonlyMap<number, RowRef>; pins: ChordPins },
  mine: { moved: ReadonlyMap<number, RowRef>; pins: ChordPins },
): { moved: Map<number, RowRef>; pins: Map<number, Map<number, number>> } {
  const pins = new Map<number, Map<number, number>>();
  for (const [l, m] of shared.pins) pins.set(l, new Map(m));
  for (const [l, m] of mine.pins) pins.set(l, new Map(m));
  return { moved: new Map([...shared.moved, ...mine.moved]), pins };
}
