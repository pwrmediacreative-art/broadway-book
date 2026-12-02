// Chord pins and shared placements (lyrics views). Numbers only; fixtures use made-up
// placeholder lines, never real lyrics.
import { describe, expect, it } from "vitest";
import { buildView, parseChart } from "../chart";
import { wordTimes } from "./match";
import {
  barRows,
  decodeChordWords,
  encodeChordWords,
  mergePlacements,
  placeLines,
  wordBarsOf,
  wordStarts,
  type RowRef,
} from "./place";

const view = buildView(parseChart("{title: Test}\n{key: G}\n\n[V] 1 1 4 4\n5 5 1 1\n").doc);
const lines = [{ t: null, text: "one two three four" }, { t: null, text: "five six" }];

describe("word times", () => {
  it("gives each word the bar it starts in", () => {
    expect(wordBarsOf("one two three four", 4)).toEqual([0, 1, 2, 3]);
    expect(wordBarsOf("one two", 4)).toEqual([0, 2]);
  });
  it("spreads untimed lines evenly by syllable", () => {
    expect(wordStarts("one two", 0, 2, 4, false)).toEqual([0, 4]);
  });
  it("paces timed lines at about a syllable per eighth note, squeezed when short", () => {
    expect(wordStarts("one two three", 1, 4, 4, true)).toEqual([4, 4.5, 5]);
    expect(wordStarts("one two three four", 0, 0.25, 4, true)).toEqual([0, 0.25, 0.5, 0.75]);
  });
  it("reads word stamps from enhanced LRC", () => {
    expect(wordTimes("<00:01.50> one <00:02.00> two three")).toEqual([1.5, 2, 2]);
    expect(wordTimes("one two")).toBeUndefined();
    expect(wordTimes("one <00:02.00> two")).toBeUndefined();
  });
  it("moved lines spread over their whole new row", () => {
    const rows = barRows(view);
    const placed = placeLines(view, lines, new Map([[1, rows[1].ref]]));
    const five = placed.get(rows[1].key)!.find((x) => x.line === 1)!;
    expect(five.moved).toBe(true);
    expect(five.wordPos).toEqual([0, 8]);
  });
});

describe("saved chord pins", () => {
  it("round-trips, in (line, chord) order, numbers only", () => {
    const pins = new Map([
      [4, new Map([[2, 1]])],
      [1, new Map([[8, 0], [0, 2]])],
    ]);
    const flat = encodeChordWords(pins);
    expect(flat).toEqual([1, 0, 2, 1, 8, 0, 4, 2, 1]);
    expect(encodeChordWords(decodeChordWords(flat))).toEqual(flat);
  });
  it("leaves out numbers the database would refuse", () => {
    expect(encodeChordWords(new Map([[0, new Map([[200, 0], [0, 64], [1, 1]])]]))).toEqual([0, 1, 1]);
    expect(encodeChordWords(new Map([[500, new Map([[0, 0]])]]))).toEqual([]);
    expect(decodeChordWords([1, 2])).toEqual(new Map());
  });
});

describe("shared placements", () => {
  const rows = barRows(view);
  const a: RowRef = rows[0].ref;
  const b: RowRef = rows[1].ref;
  it("the player's own moves win over everyone's, line by line", () => {
    const shared = { moved: new Map([[0, a], [1, a]]), pins: new Map([[0, new Map([[0, 3]])], [1, new Map([[8, 1]])]]) };
    const mine = { moved: new Map([[1, b]]), pins: new Map([[1, new Map([[0, 0]])]]) };
    const m = mergePlacements(shared, mine);
    expect(m.moved.get(0)).toEqual(a);
    expect(m.moved.get(1)).toEqual(b);
    expect(m.pins.get(0)).toEqual(new Map([[0, 3]]));
    expect(m.pins.get(1)).toEqual(new Map([[0, 0]])); // the player's pins replace the line's
  });
});
