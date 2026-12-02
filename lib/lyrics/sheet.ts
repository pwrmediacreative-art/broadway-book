// "Both" view, laid out like a chord sheet: each lyric line with every chord written above the
// word sung when it changes. Pure: no network, no storage, never stores text.
//
// One bar row at a time, for one pass through its section. Each chord has a time in the row
// (its bar, and its place in a split bar: "1 4" = beat 1 and beat 3 in 4/4). Each word has a
// time too (lib/lyrics/place wordPos: from word-timed lyrics, else estimated from the line's time,
// the tempo and its syllables). A chord goes over the first word that starts on or after it and
// before the next chord (a word sung just before the beat is a pickup: it comes before the
// chord). A chord with no such word is held over a gap: inside a line it sits over nothing
// between two words; before or after the words it goes on a numbers-only line, so no change is
// ever lost. A player's pin (chord → word) wins over the estimate.
import { chordId, splitWords, type Placed } from "./place";

/** A chord in a row: its bar (0 = first of the row) and its place in that bar (0 = first). */
export interface ChordRef {
  bar: number;
  k: number;
}
export interface SheetWord {
  line: number;
  word: number; // its number in the line (splitWords)
  text: string;
}
export interface Seg {
  chords: ChordRef[]; // written above (none = the words carry on under the last chord)
  words: SheetWord[]; // under them (none = a chord held over a gap)
}
export type SheetLine = { kind: "lyric"; line: number; segs: Seg[] } | { kind: "bars"; chords: ChordRef[] };

/** How early a word may start and still count as on the beat, in beats (estimates are rough). */
export const EARLY = 0.25;

const ref = (c: ChordRef): ChordRef => ({ bar: c.bar, k: c.k });
const before = (a: ChordRef, b: ChordRef) => a.bar < b.bar || (a.bar === b.bar && a.k < b.k);

/**
 * A bar row's lyric and numbers-only lines, in the order they're played.
 * `beats` = how many chords each bar of the row has (1 = whole bar, 2+ = split bar);
 * `bpb` = beats per bar; `placed` = the lines under this row for one pass;
 * `pins` = line → (chord id → word of that line), set by the player or agreed by everyone.
 */
export function sheetRow(
  beats: readonly number[],
  bpb: number,
  placed: readonly Placed[],
  pins?: ReadonlyMap<number, ReadonlyMap<number, number>>,
): SheetLine[] {
  const lines = [...placed].filter((p) => p.wordPos.length).sort((a, b) => a.line - b.line);
  const words: (SheetWord & { pos: number; chords: ChordRef[] })[] = lines.flatMap((p) =>
    splitWords(p.text).map((text, word) => ({ line: p.line, word, text, pos: p.wordPos[word] ?? 0, chords: [] as ChordRef[] })),
  );
  const chords = beats.flatMap((n, bar) =>
    Array.from({ length: Math.max(1, n) }, (_, k) => ({ bar, k, pos: bar * bpb + (k * bpb) / Math.max(1, n) })),
  );

  // Pins: chord id → the word it's on (a later line wins if two lines pinned the same chord).
  const pinned = new Map<number, number>();
  for (const p of lines) {
    for (const [c, w] of pins?.get(p.line) ?? []) {
      const i = words.findIndex((x) => x.line === p.line && x.word === w);
      if (i >= 0) pinned.set(c, i);
    }
  }
  const pinnedWords = new Set(pinned.values());
  const gaps: (ChordRef & { pos: number })[] = [];
  let from = 0; // chords keep their order: never back to a word before the last chord's
  chords.forEach((c, i) => {
    const ref = { bar: c.bar, k: c.k };
    const pin = pinned.get(chordId(c.bar, c.k));
    if (pin !== undefined) {
      words[pin].chords.push(ref);
      from = Math.max(from, pin);
      return;
    }
    const end = i + 1 < chords.length ? chords[i + 1].pos - EARLY : Infinity;
    let w = from;
    while (w < words.length && (words[w].pos < c.pos - EARLY || (w === from && words[w].chords.length > 0 && pinnedWords.has(w)))) w++;
    if (w < words.length && words[w].pos < end) {
      words[w].chords.push(ref);
      from = w;
    } else {
      gaps.push(c); // pos stays inside: only { bar, k } is handed out
    }
  });

  // Play order: words in line order, each held chord before the first word that comes after it.
  type Item = { gap: ChordRef } | { word: number };
  const seq: Item[] = [];
  let g = 0;
  words.forEach((w, i) => {
    while (g < gaps.length && gaps[g].pos < w.pos - EARLY && (!w.chords.length || before(gaps[g], w.chords[0]))) seq.push({ gap: ref(gaps[g++]) });
    seq.push({ word: i });
  });
  while (g < gaps.length) seq.push({ gap: ref(gaps[g++]) });

  const out: SheetLine[] = [];
  let cur = null as { kind: "lyric"; line: number; segs: Seg[] } | null;
  let nums: ChordRef[] = [];
  const flush = () => {
    if (nums.length) out.push({ kind: "bars", chords: nums });
    nums = [];
  };
  seq.forEach((it, i) => {
    if ("gap" in it) {
      const next = seq.slice(i + 1).find((x): x is { word: number } => "word" in x);
      if (cur && next && words[next.word].line === cur.line) cur.segs.push({ chords: [it.gap], words: [] });
      else {
        cur = null;
        nums.push(it.gap);
      }
      return;
    }
    const w = words[it.word];
    if (!cur || cur.line !== w.line) {
      flush();
      cur = { kind: "lyric", line: w.line, segs: [] };
      out.push(cur);
    }
    const word = { line: w.line, word: w.word, text: w.text };
    const last = cur.segs.at(-1);
    if (w.chords.length || !last || !last.words.length) cur.segs.push({ chords: w.chords, words: [word] });
    else last.words.push(word);
  });
  flush();
  return out;
}
