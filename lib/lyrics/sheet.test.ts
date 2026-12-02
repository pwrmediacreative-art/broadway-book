// Both view as a chord sheet (lib/lyrics/sheet). Placeholder lines only, never real lyrics.
import { describe, expect, it } from "vitest";
import { buildView, parseChart } from "../chart";
import { autoSpots, barRows, placeLines, type Placed } from "./place";
import { sheetRow } from "./sheet";

const p = (line: number, text: string, wordBar: number[]): Placed => ({ line, text, moved: false, pass: 0, bars: [], wordBar });

describe("sheetRow", () => {
  it("puts each bar's numbers over the words that start in it", () => {
    expect(sheetRow(4, [p(0, "one two three four", [0, 1, 2, 3])])).toEqual([
      { kind: "lyric", line: 0, segs: [{ bar: 0, text: "one" }, { bar: 1, text: "two" }, { bar: 2, text: "three" }, { bar: 3, text: "four" }] },
    ]);
  });
  it("keeps a bar inside the line with no word as numbers over nothing", () => {
    expect(sheetRow(4, [p(0, "one two", [0, 2])])[0]).toEqual({
      kind: "lyric",
      line: 0,
      segs: [{ bar: 0, text: "one" }, { bar: 1, text: "" }, { bar: 2, text: "two" }],
    });
  });
  it("gives bars no line takes a numbers-only line, before and after", () => {
    expect(sheetRow(4, [p(0, "one two", [1, 2])])).toEqual([
      { kind: "bars", bars: [0] },
      { kind: "lyric", line: 0, segs: [{ bar: 1, text: "one" }, { bar: 2, text: "two" }] },
      { kind: "bars", bars: [3] },
    ]);
  });
  it("a row nobody sings is all numbers", () => {
    expect(sheetRow(4, [])).toEqual([{ kind: "bars", bars: [0, 1, 2, 3] }]);
  });
  it("two lines sharing a bar: the earlier gets its numbers, the later leads with its words", () => {
    expect(sheetRow(4, [p(0, "one two", [0, 1]), p(1, "three four", [1, 3])])).toEqual([
      { kind: "lyric", line: 0, segs: [{ bar: 0, text: "one" }, { bar: 1, text: "two" }] },
      { kind: "lyric", line: 1, segs: [{ bar: null, text: "three" }, { bar: 2, text: "" }, { bar: 3, text: "four" }] },
    ]);
  });
  it("a line entirely inside another line's bar still shows its words", () => {
    const out = sheetRow(2, [p(0, "one two", [0, 1]), p(1, "three", [1])]);
    expect(out[1]).toEqual({ kind: "lyric", line: 1, segs: [{ bar: null, text: "three" }] });
  });
});

describe("passes", () => {
  const view = buildView(parseChart("{title: Test}\n{key: G}\n\n[V] 1 1 4 4\n[C x2] 4 5 1 1\n").doc);
  const lines = ["a b", "c d", "e f"].map((text) => ({ t: null, text }));
  it("knows which time through a repeated section each line is sung", () => {
    expect(autoSpots(view, lines).map((s) => s.pass)).toEqual([0, 0, 1]);
    const placed = placeLines(view, lines, new Map());
    const rows = barRows(view);
    expect(placed.get(rows[1].key)?.map((x) => x.pass)).toEqual([0, 1]);
  });
});
