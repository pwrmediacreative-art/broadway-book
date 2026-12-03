// Lyrics views: words over bars, and the /api/lyrics per-visitor limit.
// Fixtures use made-up placeholder lines only, never real lyrics.
import { describe, expect, it } from "vitest";
import { buildView, parseChart } from "../chart";
import { allow, resetLimits, retryAfter } from "./limit";
import { autoPlace, autoSpots, placeLines, syllables, wordsOverBars } from "./place";

const chart = (head: string, body: string) => buildView(parseChart(`{title: Test}\n${head}\n\n${body}\n`).doc);
// 120 bpm 4/4: one bar = 2 seconds. Intro bars 0-3, V 4-7 and 8-11, C 12-15 then 16-19.
const BODY = "[Intro] 1 4 5 1\n[V] 1 1 4 4\n5 5 1 1\n[C x2] 4 5 1 1";
const timed = chart("{key: G} {bpm: 120} {time: 4/4}", BODY);
const untimed = chart("{key: G}", BODY);

describe("syllables", () => {
  it("counts vowel groups, a silent final e dropped, at least one", () => {
    expect(syllables("one")).toBe(1);
    expect(syllables("over")).toBe(2);
    expect(syllables("another")).toBe(3);
    expect(syllables("tune")).toBe(1);
    expect(syllables("hmm")).toBe(1);
    expect(syllables("—")).toBe(1);
  });
});

describe("words over bars", () => {
  it("spreads a line's words over the whole row by syllable", () => {
    expect(wordsOverBars("one two three four", 4)).toEqual(["one", "two", "three", "four"]);
    expect(wordsOverBars("one two", 4)).toEqual(["one", "", "two", ""]);
  });
  it("keeps the words inside the stretch they are sung over", () => {
    expect(wordsOverBars("one two three four", 4, 2, 4)).toEqual(["", "", "one two", "three four"]);
  });
  it("never loses or reorders a word", () => {
    const text = "a longer placeholder line with several words in it";
    const out = wordsOverBars(text, 4, 1, 3);
    expect(out.filter(Boolean).join(" ")).toBe(text);
    expect(out[0]).toBe("");
    expect(out[3]).toBe("");
  });
  it("empty rows and lines", () => {
    expect(wordsOverBars("one", 0)).toEqual([]);
    expect(wordsOverBars("", 2)).toEqual(["", ""]);
  });
});

describe("spots", () => {
  it("timed: a line covers bars up to the next line in the same row", () => {
    const lines = [
      { t: 8, text: "first half words" },
      { t: 12, text: "second half words" },
      { t: 16, text: "next row" },
      { t: 24, text: "chorus" },
      { t: 32, text: "chorus again" },
    ];
    expect(autoSpots(timed, lines).slice(0, 3)).toMatchObject([
      { row: 1, from: 0, to: 2 },
      { row: 1, from: 2, to: 4 },
      { row: 2, from: 0, to: 4 },
    ]);
    expect(autoPlace(timed, lines)).toEqual([1, 1, 2, 3, 3]);
  });
  it("untimed: every line covers its whole row", () => {
    const spots = autoSpots(untimed, [{ t: null, text: "one" }, { t: null, text: "two" }]);
    expect(spots.every((s) => s.from === 0 && s.to === 4)).toBe(true);
  });
  it("timed lines are sung from their own time, about a syllable per eighth note", () => {
    const more = [16, 24, 32].map((t) => ({ t, text: "more" }));
    const rows = placeLines(timed, [{ t: 8, text: "first half words" }, { t: 12, text: "second half" }, ...more], new Map());
    expect(rows.get("1.0")!.map((p) => p.bars)).toEqual([
      ["first half words", "", "", ""],
      ["", "", "second half", ""],
    ]);
    expect(rows.get("1.0")!.map((p) => p.wordPos)).toEqual([
      [0, 0.5, 1],
      [8, 9],
    ]);
  });
});

describe("lyrics request limit", () => {
  it("allows up to the limit in the window, then says when to come back", () => {
    resetLimits();
    const t = 1_000_000;
    expect(allow("p", t, 3, 60_000)).toBe(true);
    expect(allow("p", t + 1, 3, 60_000)).toBe(true);
    expect(allow("p", t + 2, 3, 60_000)).toBe(true);
    expect(allow("p", t + 3, 3, 60_000)).toBe(false);
    expect(retryAfter("p", t + 3, 3, 60_000)).toBe(60);
    expect(allow("other", t + 3, 3, 60_000)).toBe(true);
    expect(allow("p", t + 60_001, 3, 60_000)).toBe(true);
  });
});
