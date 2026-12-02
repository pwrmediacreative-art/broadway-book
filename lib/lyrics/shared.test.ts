// Word moves and shared placements (lyrics views, part 2). Numbers only; fixtures use made-up
// placeholder lines, never real lyrics.
import { describe, expect, it } from "vitest";
import { buildView, parseChart } from "../chart";
import {
  barRows,
  decodeWordBars,
  encodeWordBars,
  mergePlacements,
  moveWord,
  pinWords,
  placeLines,
  wordBarsOf,
  type RowRef,
} from "./place";

const view = buildView(parseChart("{title: Test}\n{key: G}\n\n[V] 1 1 4 4\n5 5 1 1\n").doc);
const lines = [{ t: null, text: "one two three four" }, { t: null, text: "five six" }];

describe("word bars", () => {
  it("gives each word the bar it starts in", () => {
    expect(wordBarsOf("one two three four", 4)).toEqual([0, 1, 2, 3]);
    expect(wordBarsOf("one two", 4)).toEqual([0, 2]);
  });
  it("moves the words around a moved word along, keeping their order", () => {
    // word 1 to bar 3: the words after it can't sit in an earlier bar
    expect(pinWords([0, 1, 2, 3], new Map([[1, 3]]), 4)).toEqual([0, 3, 3, 3]);
    // word 2 to bar 0: the words before it can't sit in a later bar
    expect(pinWords([0, 1, 2, 3], new Map([[2, 0]]), 4)).toEqual([0, 0, 0, 3]);
  });
  it("drops a move to a bar or word the line no longer has", () => {
    expect(pinWords([0, 1, 2, 3], new Map([[1, 7]]), 4)).toEqual([0, 1, 2, 3]);
    expect(pinWords([0, 1], new Map([[5, 0]]), 4)).toEqual([0, 1]);
  });
  it("keeps earlier moves in order with the newest one", () => {
    const pins = moveWord(new Map([[3, 1]]), 0, 2); // word 3 was in bar 1, word 0 now goes to bar 2
    expect([...pins].sort()).toEqual([
      [0, 2],
      [3, 2],
    ]);
    expect(pinWords([0, 1, 2, 3], pins, 4)).toEqual([2, 2, 2, 2]);
  });
  it("applies word moves when placing lines", () => {
    const placed = placeLines(view, lines, new Map(), new Map([[0, new Map([[0, 1]])]]));
    const first = [...placed.values()].flat().find((p) => p.line === 0)!;
    expect(first.wordBar[0]).toBe(1);
    expect(first.bars[0]).toBe("");
    expect(first.bars[1].startsWith("one")).toBe(true);
  });
});

describe("saved word moves", () => {
  it("round-trips, in (line, word) order, numbers only", () => {
    const pins = new Map([
      [4, new Map([[2, 1]])],
      [1, new Map([[3, 0], [0, 2]])],
    ]);
    const flat = encodeWordBars(pins);
    expect(flat).toEqual([1, 0, 2, 1, 3, 0, 4, 2, 1]);
    expect(encodeWordBars(decodeWordBars(flat))).toEqual(flat);
  });
  it("leaves out numbers the database would refuse", () => {
    expect(encodeWordBars(new Map([[0, new Map([[200, 0], [0, 64], [1, 1]])]]))).toEqual([0, 1, 1]);
    expect(encodeWordBars(new Map([[500, new Map([[0, 0]])]]))).toEqual([]);
    expect(decodeWordBars([1, 2])).toEqual(new Map());
  });
});

describe("shared placements", () => {
  const rows = barRows(view);
  const a: RowRef = rows[0].ref;
  const b: RowRef = rows[1].ref;
  it("the player's own moves win over everyone's, line by line", () => {
    const shared = { moved: new Map([[0, a], [1, a]]), pins: new Map([[0, new Map([[0, 3]])], [1, new Map([[1, 1]])]]) };
    const mine = { moved: new Map([[1, b]]), pins: new Map([[1, new Map([[0, 0]])]]) };
    const m = mergePlacements(shared, mine);
    expect(m.moved.get(0)).toEqual(a);
    expect(m.moved.get(1)).toEqual(b);
    expect(m.pins.get(0)).toEqual(new Map([[0, 3]]));
    expect(m.pins.get(1)).toEqual(new Map([[0, 0]])); // the player's word moves replace the line's
  });
});
