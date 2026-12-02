// "Both" view, laid out like a chord sheet: each lyric line with the numbers written above the
// word where each bar starts. Pure: no network, no storage, never stores text.
//
// One bar row at a time (4 bars a row), for one pass through its section:
// * a lyric line takes every bar from its first word's bar to its last word's bar; each bar puts
//   its numbers over the words that start in it (a bar inside the line where no word starts shows
//   its numbers over nothing);
// * a bar no line takes (a gap, a turnaround, an unsung row) goes on a numbers-only line of its
//   own, so no change is ever lost;
// * where two lines share a bar, the earlier line gets the bar's numbers and the later line's
//   words in it come first, with no numbers over them.
import { splitWords, type Placed } from "./place";

export interface Seg {
  bar: number | null; // the bar (0 = first of the row) whose numbers sit above, null = none
  text: string; // the words under them ("" = numbers alone)
}
export type SheetLine = { kind: "lyric"; line: number; segs: Seg[] } | { kind: "bars"; bars: number[] };

/** A bar row's lyric and numbers-only lines, in the order they're played. `placed` = the lines
 *  under this row for one pass. */
export function sheetRow(bars: number, placed: readonly Placed[]): SheetLine[] {
  const lines = [...placed].filter((p) => p.wordBar.length).sort((a, b) => a.line - b.line);
  const claim: number[] = Array.from({ length: bars }, () => -1);
  lines.forEach((p, i) => {
    const first = Math.min(...p.wordBar);
    const last = Math.max(...p.wordBar);
    for (let b = Math.max(0, first); b <= Math.min(bars - 1, last); b++) if (claim[b] < 0) claim[b] = i;
  });
  const wordsAt = (p: Placed, test: (b: number) => boolean) =>
    splitWords(p.text)
      .filter((_, w) => test(p.wordBar[w] ?? 0))
      .join(" ");

  const out: SheetLine[] = [];
  const done = new Set<number>();
  let pending: number[] = [];
  let cur = null as { kind: "lyric"; line: number; segs: Seg[] } | null;
  const flush = () => {
    if (pending.length) out.push({ kind: "bars", bars: pending });
    pending = [];
  };
  for (let b = 0; b < bars; b++) {
    const i = claim[b];
    if (i < 0) {
      cur = null;
      pending.push(b);
      continue;
    }
    const p = lines[i];
    if (cur?.line !== p.line) {
      flush();
      cur = { kind: "lyric", line: p.line, segs: [] };
      out.push(cur);
      done.add(i);
      // Words sung in an earlier bar that another line already took: they lead, without numbers.
      const lead = wordsAt(p, (x) => x < b);
      if (lead) cur.segs.push({ bar: null, text: lead });
    }
    cur.segs.push({ bar: b, text: wordsAt(p, (x) => x === b) });
  }
  flush();
  // A line whose words all fall in a bar another line took: after the rest, words only.
  lines.forEach((p, i) => {
    if (!done.has(i)) out.push({ kind: "lyric", line: p.line, segs: [{ bar: null, text: p.text }] });
  });
  return out;
}
