// setBpm (lib/tempo/chart): only the tempo changes.
import { describe, expect, it } from "vitest";
import { setBpm } from "./chart";

const base = "{title: Test}\n{artist: Band}\n{key: G} {time: 4/4}\n\n[V] 1 4 5 1\n";

describe("setBpm", () => {
  it("adds {bpm:} right after {key:}, nothing else changes", () => {
    expect(setBpm(base, 120)).toBe(base.replace("{key: G} {time: 4/4}", "{key: G} {bpm: 120} {time: 4/4}"));
  });
  it("replaces a BPM that's already there", () => {
    const had = base.replace("{key: G}", "{key: G} {bpm: 96}");
    expect(setBpm(had, 120)).toBe(base.replace("{key: G}", "{key: G} {bpm: 120}"));
  });
  it("refuses text that isn't canonical (a script must not rewrite it)", () => {
    expect(setBpm(base.replace("[V] 1 4 5 1", "[V]   1 4 5 1"), 120)).toBeNull();
  });
  it("refuses a tempo the chart format can't hold", () => {
    expect(setBpm(base, 1000)).toBeNull();
    expect(setBpm(base, 12.5)).toBeNull();
  });
});
