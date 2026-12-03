// Does the chart's BPM fit the lyric timing (lib/lyrics/fit)? Placeholder lines only.
import { describe, expect, it } from "vitest";
import { buildView, parseChart } from "../chart";
import { bestTempo, tempoFit } from "./fit";

// 4 + 8 + 4×2 = 20 bars. At 120 bpm 4/4 a bar is 2 seconds.
const BODY = "[Intro] 1 4 5 1\n[V] 1 1 4 4\n5 5 1 1\n[C x2] 4 5 1 1";
const chart = (head: string) => buildView(parseChart(`{title: Test}\n${head}\n\n${BODY}\n`).doc);
const at = (...secs: number[]) => secs.map((t) => ({ t, text: "line" }));
// Lines at bars 4, 6, 8, 10, 12, 14, 16 (verse and choruses) at 120 bpm.
const sung = at(8, 12, 16, 20, 24, 28, 32);

describe("tempoFit", () => {
  it("the right tempo fits: lines start at phrase starts and end inside the chart", () => {
    expect(tempoFit(chart("{key: G} {bpm: 120} {time: 4/4}"), sung)).toMatchObject({ ok: true, reason: "fits", offset: 0, score: 1 });
  });
  it("allows a little silence before the band starts", () => {
    const late = sung.map((l) => ({ ...l, t: l.t + 1 })); // half a bar late
    expect(tempoFit(chart("{key: G} {bpm: 120} {time: 4/4}"), late)).toMatchObject({ ok: true, score: 1 });
  });
  it("a tempo 15% off drifts across the bars and fails", () => {
    expect(tempoFit(chart("{key: G} {bpm: 138} {time: 4/4}"), sung).ok).toBe(false);
  });
  it("lyrics running far past the chart fail (repeats not written out, or a wrong tempo)", () => {
    expect(tempoFit(chart("{key: G} {bpm: 120} {time: 4/4}"), at(8, 16, 24, 32, 120))).toMatchObject({ ok: false, reason: "too-long" });
  });
  it("needs a BPM, timed lines and enough of them", () => {
    expect(tempoFit(chart("{key: G}"), sung).reason).toBe("no-bpm");
    expect(tempoFit(chart("{key: G} {bpm: 120}"), sung.map((l) => ({ ...l, t: null }))).reason).toBe("untimed");
    expect(tempoFit(chart("{key: G} {bpm: 120}"), at(8, 12)).reason).toBe("too-few-lines");
  });
});

describe("bestTempo", () => {
  const view = chart("{key: G} {time: 4/4}");
  it("takes a looked-up tempo that fits", () => {
    expect(bestTempo(view, sung, 120)?.bpm).toBe(120);
  });
  it("tries double and half (BPM sites often list one of those)", () => {
    expect(bestTempo(view, sung, 60)?.bpm).toBe(120);
  });
  it("null when nothing fits", () => {
    expect(bestTempo(view, sung, 97)).toBeNull();
  });
});
