// Both view as a chord sheet, chords on the exact word (lib/lyrics/sheet). Placeholder lines
// only ("one two three"), never real lyrics.
import { describe, expect, it } from "vitest";
import { buildView, parseChart } from "../chart";
import { autoSpots, barRows, chordId, placeLines, type Placed } from "./place";
import { sheetRow } from "./sheet";

const p = (line: number, text: string, wordPos: number[]): Placed => ({
  line,
  text,
  moved: false,
  pass: 0,
  bars: [],
  wordBar: wordPos.map((x) => Math.floor(x / 4)),
  wordPos,
});
const c = (bar: number, k = 0) => ({ bar, k });
const w = (line: number, word: number, text: string) => ({ line, word, text });

describe("sheetRow: chords on the exact word", () => {
  it("puts each chord over the word sung when it changes", () => {
    expect(sheetRow([1, 1, 1, 1], 4, [p(0, "one two three four", [0, 4, 8, 12])])).toEqual([
      {
        kind: "lyric",
        line: 0,
        segs: [
          { chords: [c(0)], words: [w(0, 0, "one")] },
          { chords: [c(1)], words: [w(0, 1, "two")] },
          { chords: [c(2)], words: [w(0, 2, "three")] },
          { chords: [c(3)], words: [w(0, 3, "four")] },
        ],
      },
    ]);
  });
  it("a split bar puts each chord over its own word (\"1 4\": beat 1 and beat 3)", () => {
    expect(sheetRow([2], 4, [p(0, "one two three four", [0, 1, 2, 3])])).toEqual([
      {
        kind: "lyric",
        line: 0,
        segs: [
          { chords: [c(0, 0)], words: [w(0, 0, "one"), w(0, 1, "two")] },
          { chords: [c(0, 1)], words: [w(0, 2, "three"), w(0, 3, "four")] },
        ],
      },
    ]);
  });
  it("a word sung just before the beat is a pickup: the chord waits for the next word", () => {
    // "two" at beat 3.5 is before bar 1 (beat 4): bar 1's chord goes on "three".
    const out = sheetRow([1, 1], 4, [p(0, "one two three", [0, 3.5, 4])]);
    expect(out[0]).toEqual({
      kind: "lyric",
      line: 0,
      segs: [
        { chords: [c(0)], words: [w(0, 0, "one"), w(0, 1, "two")] },
        { chords: [c(1)], words: [w(0, 2, "three")] },
      ],
    });
  });
  it("a word a hair early still counts as on the beat", () => {
    const out = sheetRow([1, 1], 4, [p(0, "one two", [0, 3.8])]);
    expect(out[0].kind === "lyric" && out[0].segs[1]).toEqual({ chords: [c(1)], words: [w(0, 1, "two")] });
  });
  it("a chord held over a gap inside a line sits over nothing", () => {
    expect(sheetRow([1, 1, 1], 4, [p(0, "one two", [0, 8])])[0]).toEqual({
      kind: "lyric",
      line: 0,
      segs: [
        { chords: [c(0)], words: [w(0, 0, "one")] },
        { chords: [c(1)], words: [] },
        { chords: [c(2)], words: [w(0, 1, "two")] },
      ],
    });
  });
  it("chords before or after the words go on a numbers-only line", () => {
    expect(sheetRow([1, 1, 1, 1], 4, [p(0, "one two", [4, 6])])).toEqual([
      { kind: "bars", chords: [c(0)] },
      { kind: "lyric", line: 0, segs: [{ chords: [c(1)], words: [w(0, 0, "one"), w(0, 1, "two")] }] },
      { kind: "bars", chords: [c(2), c(3)] },
    ]);
  });
  it("a row nobody sings is all numbers", () => {
    expect(sheetRow([1, 2, 1], 4, [])).toEqual([{ kind: "bars", chords: [c(0), c(1, 0), c(1, 1), c(2)] }]);
  });
  it("two lines in one row: a chord between them gets its own numbers line", () => {
    expect(sheetRow([1, 1, 1, 1], 4, [p(0, "one two", [0, 2]), p(1, "three four", [8, 10])])).toEqual([
      { kind: "lyric", line: 0, segs: [{ chords: [c(0)], words: [w(0, 0, "one"), w(0, 1, "two")] }] },
      { kind: "bars", chords: [c(1)] },
      { kind: "lyric", line: 1, segs: [{ chords: [c(2)], words: [w(1, 0, "three"), w(1, 1, "four")] }] },
      { kind: "bars", chords: [c(3)] },
    ]);
  });
  it("a player's pin wins over the estimate", () => {
    const pins = new Map([[0, new Map([[chordId(0, 1), 3]])]]);
    expect(sheetRow([2], 4, [p(0, "one two three four", [0, 1, 2, 3])], pins)[0]).toEqual({
      kind: "lyric",
      line: 0,
      segs: [
        { chords: [c(0, 0)], words: [w(0, 0, "one"), w(0, 1, "two"), w(0, 2, "three")] },
        { chords: [c(0, 1)], words: [w(0, 3, "four")] },
      ],
    });
  });
  it("a pin to a word the line no longer has is ignored", () => {
    const pins = new Map([[0, new Map([[chordId(1, 0), 9]])]]);
    expect(sheetRow([1, 1], 4, [p(0, "one two", [0, 4])], pins)).toEqual(sheetRow([1, 1], 4, [p(0, "one two", [0, 4])]));
  });
});

describe("timing", () => {
  it("word-timed lyrics put each word at its own time", () => {
    // 60 bpm 4/4: one bar = 4 seconds.
    const view = buildView(parseChart("{title: Test}\n{key: G} {bpm: 60} {time: 4/4}\n\n[V] 1 4 5 1\n1 4 5 1\n").doc);
    const lines = [{ t: 0, text: "one two three four", w: [0, 4, 8, 12] }, ...[16, 24, 28].map((t) => ({ t, text: "more" }))];
    expect(autoSpots(view, lines)[0].words).toEqual([0, 1, 2, 3]);
    const placed = [...placeLines(view, lines, new Map()).values()].flat()[0];
    expect(placed.wordPos).toEqual([0, 4, 8, 12]);
    const out = sheetRow([1, 1, 1, 1], 4, [placed]);
    expect(out[0].kind === "lyric" && out[0].segs.map((s) => s.chords)).toEqual([[c(0)], [c(1)], [c(2)], [c(3)]]);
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
