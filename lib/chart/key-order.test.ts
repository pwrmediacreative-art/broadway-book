import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  allKeysInOrder,
  commonKey,
  KEY_ORDER,
  keyListLabel,
  keyName,
  keyPickerOptions,
  orderedKeys,
  parseKey,
  pretty,
  shiftKey,
} from ".";
import { canonKey, facets, keyOrder } from "../search/browse";
import type { SongDoc } from "../search/pack";
import { keyOptions } from "../setlists/play";
import { EXAMPLE_CHARTS } from "./examples";

const k = (s: string) => parseKey(s)!;
const MAJORS = ["Ab", "A", "Bb", "B", "C", "Db", "D", "Eb", "E", "F", "F#", "G"];
const MINORS = ["G#m", "Am", "Bbm", "Bm", "Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm"];

describe("key order: A♭ first, G last", () => {
  it("one shared order", () => {
    expect(KEY_ORDER).toHaveLength(12);
    expect(new Set(KEY_ORDER).size).toBe(12);
    expect(orderedKeys(false)).toEqual(MAJORS);
    expect(orderedKeys(true)).toEqual(MINORS);
    expect(allKeysInOrder()).toEqual([...MAJORS, ...MINORS]);
  });

  it("lists show F♯/G♭ for the 6th key, values stay F#", () => {
    expect(allKeysInOrder().map((x) => pretty(keyListLabel(x))).slice(0, 12)).toEqual(
      ["A♭", "A", "B♭", "B", "C", "D♭", "D", "E♭", "E", "F", "F♯/G♭", "G"],
    );
    expect(keyListLabel("F#m")).toBe("F#m");
    expect(keyListLabel("F# (D#m)")).toBe("F#/Gb (D#m)");
    expect(keyListLabel("Gb")).toBe("Gb");
  });

  it("song key picker: major, minor, relative", () => {
    const major = keyPickerOptions(k("C"), "minor");
    expect(major.map((o) => o.value)).toEqual(MAJORS);
    expect(major[10].label).toBe("F#/Gb");
    expect(keyPickerOptions(k("Am"), "minor").map((o) => o.value)).toEqual(MINORS);
    const rel = keyPickerOptions(k("Am"), "relative");
    expect(rel[0].label).toBe("Ab (Fm)");
    expect(rel[11].label).toBe("G (Em)");
  });

  it("a chart in G♭ keeps its own spelling in the picker", () => {
    const o = keyPickerOptions(k("Gb"), "minor");
    expect(o[10]).toMatchObject({ value: "Gb", label: "Gb" });
    expect(o[0].value).toBe("Ab");
    expect(o[11].value).toBe("G");
  });

  it("setlist key picker uses the same order", () => {
    const major = EXAMPLE_CHARTS.find((c) => /\{key: [A-G][b#]?\}/.test(c.text))!;
    expect(keyOptions(major.text).map((o) => o.value)[0]).toBe("Ab");
    expect(keyOptions(major.text).map((o) => o.value)[11]).toBe("G");
  });

  it("home: Sort by key and Key chips go A♭ … G, unknown last", () => {
    const names = ["C", "Gm", "G", "Ab", "G#m", "F#", "Gb", null, "Am", "A"];
    const sorted = [...names].sort((a, b) => keyOrder(a) - keyOrder(b)).map(canonKey);
    expect(sorted).toEqual(["Ab", "G#m", "A", "Am", "C", "F#", "F#", "G", "Gm", null]);
    const docs = names.map((key, i) => ({ key, t: `S${i}`, tags: [] }) as unknown as SongDoc);
    const chips = facets(docs).keys.map((x) => x.value);
    expect(chips[0]).toBe("Ab");
    expect(chips[chips.length - 1]).toBe("Gm");
  });

  it("transposing is unchanged (pitch-class lookups)", () => {
    expect(keyName(commonKey(6, false))).toBe("F#");
    expect(keyName(commonKey(8, true))).toBe("G#m");
    expect(keyName(shiftKey(k("G"), 2))).toBe("A");
    expect(keyName(shiftKey(k("Bb"), -2))).toBe("Ab");
  });

  it("no screen builds a key list from keyChoices directly", () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(f) && !f.includes(".test.")) files.push(p);
      }
    };
    walk("app");
    const bad = files.filter((f) => /keyChoices\(/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
