"use client";

import { useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import {
  barScale,
  beatsPerBar,
  layoutRow,
  pretty,
  splitQuality,
  type BarCell,
  type BeatView,
  type CellView,
  type ChartView,
  type GridLine,
  type Hairpin,
  type Note,
} from "@/lib/chart";
import { chordId, rowKey, type ChordPins, type Placed } from "@/lib/lyrics/place";
import { sheetRow, type ChordRef } from "@/lib/lyrics/sheet";

// Every size below is in em, relative to the chart's font size, so the whole chart
// scales together (song page: fixed size; stage mode: auto-fit or the player's size).

export function Caret({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 12" className={className} aria-hidden>
      <polyline points="2,11 10,2 18,11" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Fermata({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 14" className={className} aria-hidden>
      <path d="M2 13 A10 10 0 0 1 22 13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="12" cy="10" r="2.4" fill="currentColor" />
    </svg>
  );
}

function Name({ b, chords }: { b: BeatView; chords: boolean }) {
  const p = chords ? b.c : b.n;
  if (b.kind === "repeat") return <span className="text-bb-chart-white/85">%</span>;
  if (b.kind === "nc") return <span className="text-[0.8em]">N.C.</span>;
  const [inline, sup] = splitQuality(p.qual);
  return (
    <>
      <span>
        {pretty(p.root)}
        {inline}
      </span>
      {sup && <sup className="ml-[0.03em] text-[0.6em]">{pretty(sup)}</sup>}
      {p.bass && <span className="text-[0.8em]">/{pretty(p.bass)}</span>}
    </>
  );
}

/** Long-press support (song page + stage): which beats carry a personal flag, which one is held. */
export interface HoldMarks {
  flagged: Set<string>; // "section.bar.beat" (lib/flags/ref refKey)
  selected: string | null;
}
type BeatSpot = { id: string; hold: HoldMarks } | null;

function Beat({ b, chords, marks, spot }: { b: BeatView; chords: boolean; marks: boolean; spot?: BeatSpot }) {
  const selected = spot && spot.hold.selected === spot.id;
  return (
    <span
      data-beat={spot?.id}
      className={`relative inline-flex flex-col items-start px-[0.1em] ${
        spot ? "select-none [-webkit-touch-callout:none]" : ""
      } ${selected ? "rounded-[0.12em] bg-bb-downbeat-amber/25 outline outline-[0.06em] outline-bb-downbeat-amber" : ""}`}
    >
      {spot?.hold.flagged.has(spot.id) && (
        <span className="bb-dot bb-dot-flag absolute right-0 top-0 size-[0.24em]" aria-label="flagged" role="img" />
      )}
      {marks && (
        <span className="relative h-[0.42em] w-full min-w-[0.5em]" aria-hidden>
          {b.push && <Caret className="absolute bottom-0 left-0 h-[0.36em] w-[0.55em] text-bb-downbeat-amber" />}
          {b.end === "fermata" && (
            <Fermata className="absolute bottom-0 left-1/2 h-[0.4em] w-[0.75em] -translate-x-1/2 text-bb-downbeat-amber" />
          )}
          {b.end === "stop" && (
            <span className="bb-dot absolute bottom-[0.04em] right-0 size-[0.28em] bg-bb-chart-stop-red" />
          )}
        </span>
      )}
      <span className={`relative inline-flex items-baseline whitespace-nowrap ${b.diamond ? "px-[0.34em] py-[0.18em]" : ""}`}>
        {b.diamond && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            <polygon points="50,3 97,50 50,97 3,50" fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        <span className="sr-only">
          {[b.push && "push", b.diamond && "diamond", b.end === "stop" && "stop", b.end === "fermata" && "hold"]
            .filter(Boolean)
            .join(" ")}{" "}
        </span>
        <Name b={b} chords={chords} />
      </span>
    </span>
  );
}

function Bar({
  cell,
  chords,
  marks,
  spot,
  paper,
}: {
  cell: BarCell;
  chords: boolean;
  marks: boolean;
  spot?: { id: string; hold: HoldMarks } | null;
  paper?: boolean;
}) {
  const beats = cell.beats.map((b, i) => (
    <span key={i} className={i && !paper ? "border-l-[0.05em] border-bb-chart-white/45" : ""}>
      <Beat b={b} chords={chords} marks={marks} spot={spot && { id: `${spot.id}.${i}`, hold: spot.hold }} />
    </span>
  ));
  return (
    <div style={{ fontSize: `${barScale(cell, chords)}em` }}>
      {cell.beats.length === 1 ? (
        beats
      ) : paper ? (
        // Paper chart: the chords sharing a bar are underlined together ("4 1").
        <span className="inline-flex items-end gap-[0.12em] border-b-[0.07em] border-bb-chart-white pb-[0.04em]" title="Split bar">
          {beats}
        </span>
      ) : (
        <span className="inline-flex items-end rounded-[0.14em] border-[0.06em] border-bb-chart-white/75 px-[0.06em]" title="Split bar">
          {beats}
        </span>
      )}
    </div>
  );
}

/** Repeat sign drawn on a bar's edge: |: before it, :| after it. */
function RepeatMark({ end }: { end: boolean }) {
  return (
    <svg viewBox="0 0 10 24" className="h-[0.95em] w-[0.42em] shrink-0 text-bb-chart-white" role="img" aria-label={end ? "end repeat" : "start repeat"}>
      {end ? (
        <>
          <circle cx="2" cy="9" r="1.7" fill="currentColor" />
          <circle cx="2" cy="15" r="1.7" fill="currentColor" />
          <rect x="5" y="1" width="1.2" height="22" fill="currentColor" />
          <rect x="7.5" y="1" width="2.5" height="22" fill="currentColor" />
        </>
      ) : (
        <>
          <rect x="0" y="1" width="2.5" height="22" fill="currentColor" />
          <rect x="3.8" y="1" width="1.2" height="22" fill="currentColor" />
          <circle cx="8" cy="9" r="1.7" fill="currentColor" />
          <circle cx="8" cy="15" r="1.7" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

function NoteChip({ n, chords }: { n: Note; chords?: boolean }) {
  if (n.kind === "box")
    return (
      <span className="border-[0.08em] border-bb-chart-white px-[0.4em] py-[0.15em] text-[0.45em] font-semibold leading-tight text-bb-chart-white">
        {pretty(n.text)}
        {chords && n.key ? ` → ${pretty(n.key)}` : ""}
      </span>
    );
  if (n.kind === "repeat") return <span className="text-[0.5em] font-semibold text-bb-chart-white">{n.text}</span>;
  if (n.kind === "change")
    return (
      <span className="rounded-[0.3em] border-[0.08em] border-bb-key-change-blue px-[0.4em] py-[0.12em] text-[0.45em] font-semibold leading-tight text-bb-key-change-blue">
        {pretty(n.text.replace(/^Key: /, "Key → "))}
      </span>
    );
  if (n.kind === "dynamic") return <span className="text-[0.45em] italic text-bb-cue-gray">{n.text}</span>;
  return <span className="text-[0.45em] font-semibold italic leading-tight text-bb-downbeat-amber">“{n.text}”</span>;
}

function Wedge({ h }: { h: Hairpin }) {
  const open = (t: number) => (h.dir === "cresc" ? t : 1 - t);
  const a = 5 * open(h.from);
  const b = 5 * open(h.to);
  return (
    <svg
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      className="h-[0.4em] w-full text-bb-cue-gray"
      style={{ gridColumn: `${h.col + 1} / span ${h.span}`, gridRow: 3 }}
      role="img"
      aria-label={h.dir === "cresc" ? "crescendo" : "decrescendo"}
    >
      <polyline points={`0,${5 - a} 100,${5 - b}`} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <polyline points={`0,${5 + a} 100,${5 + b}`} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Where each bar sits: "section.bar", counting bars only (matches lib/flags/ref). */
type BarIds = { ids: Map<BarCell, string>; hold?: HoldMarks; play?: PlayMarks } | null;

/** Upload player: highlight the bar being played ("section.bar") and jump on tap. */
export interface PlayMarks {
  current: string | null;
  onTap: (id: string) => void;
}

function barIds(view: ChartView, hold: HoldMarks | undefined, play?: PlayMarks): BarIds {
  if (!hold && !play) return null;
  const ids = new Map<BarCell, string>();
  view.sections.forEach((s, i) => {
    let n = 0;
    for (const row of s.rows) for (const c of row) if (c.kind === "bar") ids.set(c, `${i}.${n++}`);
  });
  return { ids, hold, play };
}

function Line({ line, chords, bars, paper }: { line: GridLine; chords: boolean; bars?: BarIds; paper?: boolean }) {
  if (!line.bars.length) {
    return (
      <div className="flex flex-wrap items-center gap-[0.25em]">
        {line.after?.notes.map((n, i) => <NoteChip key={i} n={n} chords={chords} />)}
      </div>
    );
  }
  const marks = line.bars.some((x) => x.cell.beats.some((b) => b.push || b.end));
  return (
    <div className="grid grid-cols-4 gap-x-[0.35em] gap-y-[0.1em]">
      {line.above.map((g, i) => (
        <div
          key={`a${i}`}
          className="flex min-w-0 flex-wrap items-end gap-[0.2em]"
          style={{ gridColumn: `${g.col + 1} / span ${g.span}`, gridRow: 1 }}
        >
          {g.notes.map((n, j) => <NoteChip key={j} n={n} chords={chords} />)}
        </div>
      ))}
      {line.bars.map((x) => {
        const id = bars?.ids.get(x.cell);
        const plain = <Bar cell={x.cell} chords={chords} marks={marks} spot={bars?.hold && id ? { id, hold: bars.hold } : null} paper={paper} />;
        const bar =
          x.open || x.close !== null ? (
            <div className="flex flex-col">
              <div className="flex items-end gap-[0.08em]">
                {x.open && <RepeatMark end={false} />}
                <div className="min-w-0">{plain}</div>
                {x.close !== null && <RepeatMark end />}
              </div>
              {x.close && <span className="truncate text-[0.4em] italic leading-tight text-bb-cue-gray">{x.close}</span>}
            </div>
          ) : (
            plain
          );
        if (bars?.play && id) {
          const on = bars.play.current === id;
          return (
            <button
              key={x.col}
              type="button"
              data-bar
              data-play-bar={id}
              aria-current={on ? "true" : undefined}
              aria-label="Play from this bar"
              onClick={() => bars.play!.onTap(id)}
              className={`min-w-0 self-end overflow-hidden rounded-[0.12em] text-left outline-offset-[0.06em] ${on ? "bg-bb-downbeat-amber/25 outline outline-[0.08em] outline-bb-downbeat-amber" : ""}`}
              style={{ gridColumn: x.col + 1, gridRow: 2 }}
            >
              {bar}
            </button>
          );
        }
        return (
          <div key={x.col} data-bar className="min-w-0 self-end overflow-hidden" style={{ gridColumn: x.col + 1, gridRow: 2 }}>
            {bar}
          </div>
        );
      })}
      {line.after && (
        <div
          className={`flex min-w-0 flex-wrap items-center gap-[0.2em] ${line.afterBelow ? "justify-end" : "self-center"}`}
          style={{ gridColumn: `${line.after.col + 1} / span ${line.after.span}`, gridRow: line.afterBelow ? 4 : 2 }}
        >
          {line.after.notes.map((n, j) => <NoteChip key={j} n={n} chords={chords} />)}
        </div>
      )}
      {line.hairpins.map((h, i) => (
        <Wedge key={`h${i}`} h={h} />
      ))}
    </div>
  );
}

export default function Chart({
  view,
  chords,
  fontFamily,
  fontWeight,
  style,
  rootRef,
  marks,
  hold,
  play,
  columns,
  paper,
  lyrics,
}: {
  view: ChartView;
  chords: boolean;
  fontFamily: string;
  fontWeight?: number;
  style?: CSSProperties;
  rootRef?: Ref<HTMLDivElement>;
  /** Review screen only: outline these rows ("section-row") and report taps on them. */
  marks?: { rows: Set<string>; active: string | null; onTap: (row: string) => void };
  /** Song page and stage mode: tag beats for press-and-hold and draw personal flag markers. */
  hold?: HoldMarks;
  /** Upload player: bar marker + tap a bar to jump the audio there. */
  play?: PlayMarks;
  /** Full song view: sections flow into columns and are never split. `count` + `height`
   *  (stage mode) fills a fixed box, extra columns overflow to the right as pages; without
   *  them (song page) the browser makes as many ~13em columns as fit. */
  columns?: { count?: number; height?: number; innerRef?: Ref<HTMLDivElement> };
  /** Full song: drawn like a paper chart. Real section names underlined ("Verse 2"), split
   *  bars underlined instead of boxed. */
  paper?: boolean;
  /** Lyric lines under their bar rows (Q18), and "Adjust lyrics" (move a line to another row). */
  lyrics?: ChartLyrics;
}) {
  const bars = barIds(view, hold, play);
  const plain = lyrics?.plain;
  if (plain) {
    const block = (
      <div data-lyrics-block="" className={`${lyrics.mode === "only" ? WORDS : SHEET} font-bb-ui font-normal flex flex-col text-bb-chart-white`}>
        {plain.map((t, i) => (
          <p key={i} className="break-words">
            {t}
          </p>
        ))}
      </div>
    );
    if (lyrics.mode === "only") {
      return (
        <div ref={rootRef} data-lyrics-chart="" className="@container w-full leading-snug" style={{ fontFamily, fontWeight, ...style }}>
          {block}
        </div>
      );
    }
    return (
      <div ref={rootRef} className="flex w-full flex-col gap-[1em]" style={style}>
        <Chart view={view} chords={chords} fontFamily={fontFamily} fontWeight={fontWeight} hold={hold} play={play} paper={paper} />
        <div style={{ fontFamily }}>{block}</div>
      </div>
    );
  }
  return (
    <div
      ref={rootRef}
      data-lyrics-chart={lyrics ? "" : undefined}
      className="@container w-full font-bold leading-none tabular-nums"
      style={{ fontFamily, fontWeight, ...style }}
    >
      <div
        ref={columns?.innerRef}
        className={columns ? "" : "flex flex-col gap-[0.65em]"}
        style={
          columns
            ? columns.count
              ? { columnCount: columns.count, columnGap: "1.2em", columnFill: "auto", height: columns.height }
              : { columnWidth: "13em", columnGap: "1.5em" }
            : undefined
        }
      >
        {view.sections.map((s, i) => (
          <section
            key={i}
            data-section={i}
            className={
              columns
                ? `${paper ? "mb-[0.9em] gap-[0.3em]" : "mb-[0.65em] gap-[0.2em]"} flex break-inside-avoid flex-col`
                : "flex flex-col gap-[0.2em] @md:flex-row @md:gap-[0.35em]"
            }
          >
            {paper ? (
              <h2 className="shrink-0 pb-[0.1em]">
                <span className="inline-flex max-w-full flex-wrap items-baseline gap-[0.2em] break-words text-[0.7em] leading-tight text-bb-downbeat-amber underline decoration-[0.08em] underline-offset-[0.2em]">
                  {s.name}
                  {s.repeat > 1 && <span className="text-[0.85em]">×{s.repeat}</span>}
                </span>
              </h2>
            ) : (
            <h2 className={columns ? "shrink-0" : "shrink-0 @md:w-[2.2em] @md:pt-[0.3em]"}>
              <span className="inline-flex max-w-full flex-wrap items-baseline gap-[0.15em] break-words rounded-[0.15em] border-[0.06em] border-bb-downbeat-amber px-[0.3em] py-[0.12em] text-[0.55em] leading-none text-bb-downbeat-amber">
                {s.label.replace(/ x\d+$/, "")}
                {s.repeat > 1 && <span className="text-[0.85em]">×{s.repeat}</span>}
              </span>
            </h2>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-[0.3em]">
              {marks
                ? s.rows.map((row, j) => {
                    const id = `${i}-${j}`;
                    const lines = layoutRow(row).map((line, k) => <Line key={k} line={line} chords={chords} />);
                    if (!marks.rows.has(id)) return <div key={j} data-row={id} className="flex flex-col gap-[0.3em]">{lines}</div>;
                    return (
                      <button
                        key={j}
                        type="button"
                        data-row={id}
                        onClick={() => marks.onTap(id)}
                        aria-label="Unclear spot: show it in the editor"
                        className={`flex flex-col gap-[0.3em] rounded-[0.2em] text-left outline outline-[0.08em] outline-offset-[0.12em] ${
                          marks.active === id ? "bg-bb-downbeat-amber/25 outline-bb-downbeat-amber" : "bg-bb-downbeat-amber/15 outline-bb-downbeat-amber"
                        }`}
                      >
                        {lines}
                      </button>
                    );
                  })
                : lyrics?.adjust && lyrics.mode === "only"
                  ? adjustLyrics(i, s.rows, lyrics, lyrics.adjust, (line, key) => <Line key={key} line={line} chords={chords} bars={bars} paper={paper} />)
                  : lyrics?.mode === "only"
                  ? wordsOnly(i, s.rows, s.repeat, lyrics)
                  : ((lyrics && sheetLyrics(i, s.rows, s.repeat, s.label.replace(/ x\d+$/, ""), lyrics, chords, bars, beatsPerBar(view.meta.time))) ??
                    s.rows.flatMap((row, j) =>
                      layoutRow(row).map((line, k) => <Line key={`${j}-${k}`} line={line} chords={chords} bars={bars} paper={paper} />),
                    ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Lyric lines for the chart (Q18): under each bar row, keyed "section.row" (lib/lyrics/place). */
export interface ChartLyrics {
  rows: ReadonlyMap<string, Placed[]>;
  /** sheet: each lyric line with the numbers above the words (Both, like a chord sheet);
   *  only: words alone, section by section (Lyrics view). Never in Full song. */
  mode: "sheet" | "only";
  /** Set when the app can't time the words (no BPM, or one that doesn't fit the recording): the
   *  chart is drawn as usual (sheet) or not at all (only), then every line below in one block. */
  plain?: string[];
  /** Both: chords a player (or everyone) put on a word, line → (chord id → word). */
  pins?: ChordPins;
  /** "Adjust lyrics": tap a line to pick it, drag it onto another bar row to move it. */
  adjust?: {
    selected: number | null;
    pick: (line: number) => void;
    drop: (line: number, rowKey: string) => void;
    /** Both: tap a number, then the word it lands on (the chord is numbered in its row). */
    chords?: {
      selected: { row: string; pass: number; chord: number } | null;
      pick: (row: string, pass: number, chord: number) => void;
      place: (line: number, word: number) => void;
    };
  };
}

// Small next to the chart, never under 14px; scales with the chart so it pages and fits with it.
const LYRIC = "font-bb-ui font-normal leading-snug text-[length:max(0.875rem,0.32em)]";

// Lyrics view: the words are the page, so they're bigger than under the chart (never under 14px).
const WORDS = "font-bb-ui font-normal leading-snug text-[length:max(0.875rem,0.55em)]";

/** Lyrics view: a section's words in singing order, no bars. A section nobody sings in (a solo,
 *  the intro) shows how long it is instead, so the singer knows how long to wait. */
function wordsOnly(section: number, rows: CellView[][], repeat: number, lyrics: ChartLyrics): ReactNode[] {
  const prefix = `${section}.`;
  const lines = [...lyrics.rows].filter(([k]) => k.startsWith(prefix)).flatMap(([, list]) => list);
  if (!lines.length) {
    const n = rows.flat().filter((c) => c.kind === "bar").length * Math.max(1, repeat);
    return [
      <p key="n" className={`${WORDS} italic text-bb-cue-gray`}>
        {n === 1 ? "1 bar" : `${n} bars`}
      </p>,
    ];
  }
  return [
    <div key="w" className={`${WORDS} flex flex-col text-bb-chart-white`}>
      {lines
        .sort((a, b) => a.line - b.line)
        .map((p) => (
          <p key={p.line} className="break-words">
            {p.text}
          </p>
        ))}
    </div>,
  ];
}

/** "Adjust lyrics" (Lyrics view): a section's grid lines, each bar row with its lyric lines
 *  under it to drag. */
function adjustLyrics(
  section: number,
  rows: CellView[][],
  lyrics: ChartLyrics,
  adjust: NonNullable<ChartLyrics["adjust"]>,
  line: (l: GridLine, key: string) => ReactNode,
): ReactNode[] {
  const out: ReactNode[] = [];
  let r = 0;
  rows.forEach((row, j) =>
    layoutRow(row).forEach((l, k) => {
      const key = `${j}-${k}`;
      if (!l.bars.length) {
        out.push(line(l, key));
        return;
      }
      const at = rowKey(section, r++);
      const placed = lyrics.rows.get(at) ?? [];
      out.push(
        <div
          key={key}
          data-lyric-row={at}
          className="flex flex-col gap-[0.15em] rounded-bb-control data-[drop=1]:bg-bb-downbeat-amber/15 data-[drop=1]:outline data-[drop=1]:outline-[0.06em] data-[drop=1]:outline-bb-downbeat-amber"
        >
          {line(l, "l")}
          {placed.length > 0 && (
            <div className={`${LYRIC} flex flex-col gap-1`}>
              {placed.map((p) => (
                <AdjustLine key={p.line} p={p} adjust={adjust} />
              ))}
            </div>
          )}
        </div>,
      );
    }),
  );
  return out;
}

// Both: words and numbers the same size (numbers bold), never under 18px; scales with the chart.
const SHEET = "text-[length:max(1.125rem,0.78em)] leading-tight";

/** One bar's numbers in the Both view (repeat signs kept, press-and-hold kept). */
function SheetBar({ x, chords, bars }: { x: GridLine["bars"][number]; chords: boolean; bars: BarIds }) {
  const id = bars?.ids.get(x.cell);
  return (
    <span className="inline-flex items-end gap-[0.08em]">
      {x.open && <RepeatMark end={false} />}
      <Bar cell={x.cell} chords={chords} marks={false} spot={bars?.hold && id ? { id, hold: bars.hold } : null} />
      {x.close !== null && <RepeatMark end />}
    </span>
  );
}

type SheetFix = NonNullable<NonNullable<ChartLyrics["adjust"]>["chords"]>;

/**
 * Chords written over one spot of the Both view. Chords of one bar that sit together are drawn
 * as that bar (split bars boxed, repeat signs kept); a chord alone from a split bar is drawn on
 * its own. In "Adjust lyrics" each chord is a button: tap it, then the word it lands on.
 */
function SheetChords({
  list,
  l,
  at,
  pass,
  chords,
  bars,
  fix,
}: {
  list: readonly ChordRef[];
  l: GridLine;
  at: string;
  pass: number;
  chords: boolean;
  bars: BarIds;
  fix?: SheetFix;
}) {
  // Group by bar, keeping order.
  const groups: { bar: number; ks: number[] }[] = [];
  for (const c of list) {
    const g = groups.at(-1);
    if (g && g.bar === c.bar) g.ks.push(c.k);
    else groups.push({ bar: c.bar, ks: [c.k] });
  }
  return (
    <span className="inline-flex flex-wrap items-end gap-x-[0.4em]">
      {groups.map(({ bar, ks }) => {
        const x = l.bars[bar];
        if (!x) return null;
        const id = bars?.ids.get(x.cell);
        const hold = !fix && bars?.hold && id ? bars.hold : undefined;
        const whole = ks.length === x.cell.beats.length;
        if (!fix && whole) return <SheetBar key={bar} x={x} chords={chords} bars={bars} />;
        return (
          <span key={bar} className="inline-flex items-end gap-[0.08em]">
            {x.open && ks[0] === 0 && <RepeatMark end={false} />}
            {ks.map((k) => {
              const b = x.cell.beats[k];
              if (!b) return null;
              const spot = hold && id ? { id: `${id}.${k}`, hold } : null;
              const beat = (
                // Sized as a bar of its own: it has its own word, so no need to share the room.
                <span style={{ fontSize: `${barScale({ ...x.cell, beats: [b] }, chords)}em` }}>
                  <Beat b={b} chords={chords} marks={false} spot={spot} />
                </span>
              );
              if (!fix) return <span key={k}>{beat}</span>;
              const c = chordId(bar, k);
              const on = fix.selected?.row === at && fix.selected.pass === pass && fix.selected.chord === c;
              return (
                <button
                  key={k}
                  type="button"
                  data-sheet-chord={c}
                  aria-pressed={on}
                  aria-label="Move this chord: tap it, then the word it lands on"
                  onClick={() => fix.pick(at, pass, c)}
                  className={`min-h-11 min-w-11 rounded-bb-control px-[0.1em] text-left ${
                    on ? "bg-bb-downbeat-amber/25 outline outline-[0.06em] outline-bb-downbeat-amber" : "outline outline-[0.04em] outline-bb-chart-white/30"
                  }`}
                >
                  {beat}
                </button>
              );
            })}
            {x.close !== null && ks.at(-1) === x.cell.beats.length - 1 && <RepeatMark end />}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Both, like a chord sheet (lib/lyrics/sheet): each lyric line with every chord written above
 * the word sung when it changes; chords nobody sings over on a numbers-only line of their own.
 * A repeated section is written out once per pass with that pass's words. null = the section
 * has no words at all (the caller draws its normal chart rows). In "Adjust lyrics" the chords
 * and words are buttons: tap a chord, then the word it lands on; tap a word to pick its line
 * for ▲ ▼.
 */
function sheetLyrics(
  section: number,
  rows: CellView[][],
  repeat: number,
  label: string,
  lyrics: ChartLyrics,
  chords: boolean,
  bars: BarIds,
  bpb: number,
): ReactNode[] | null {
  const prefix = `${section}.`;
  const sung = [...lyrics.rows].some(([k, list]) => k.startsWith(prefix) && list.length);
  if (!sung) return null;
  const adjust = lyrics.adjust;
  const fix = adjust?.chords;
  const out: ReactNode[] = [];
  for (let p = 0; p < Math.max(1, repeat); p++) {
    if (p > 0) {
      out.push(
        <p key={`p${p}`} className="mt-[0.3em] text-[0.45em] text-bb-downbeat-amber">
          {label} · {p + 1}
        </p>,
      );
    }
    let r = 0;
    rows.forEach((row, j) =>
      layoutRow(row).forEach((l, k) => {
        const key = `${p}-${j}-${k}`;
        const notes = [...l.above.flatMap((g) => g.notes), ...(l.after?.notes ?? [])];
        if (notes.length) {
          out.push(
            <div key={`${key}n`} className="flex flex-wrap items-center gap-[0.25em]">
              {notes.map((n, i) => <NoteChip key={i} n={n} chords={chords} />)}
            </div>,
          );
        }
        if (!l.bars.length) return;
        const at = rowKey(section, r++);
        const placed = (lyrics.rows.get(at) ?? []).filter((x) => x.pass === p);
        const head = (list: readonly ChordRef[]) => <SheetChords list={list} l={l} at={at} pass={p} chords={chords} bars={bars} fix={fix} />;
        const lines = sheetRow(
          l.bars.map((x) => x.cell.beats.length),
          bpb,
          placed,
          lyrics.pins,
        );
        lines.forEach((item, i) =>
          out.push(
            item.kind === "bars" ? (
              <div key={`${key}-${i}`} data-lyric-row={at} className={`${SHEET} flex flex-wrap items-end gap-x-[0.9em]`}>
                {head(item.chords)}
              </div>
            ) : (
              <div
                key={`${key}-${i}`}
                data-lyric-row={at}
                data-sheet-line={item.line}
                className={`${SHEET} flex flex-wrap items-end gap-x-[0.35em] gap-y-[0.25em] ${
                  adjust?.selected === item.line ? "rounded-bb-control bg-bb-downbeat-amber/15" : ""
                }`}
              >
                {item.segs.map((sg, n) => (
                  <span key={n} className="flex min-w-0 max-w-full flex-col">
                    <span className="min-h-[1.1em]">{sg.chords.length > 0 && head(sg.chords)}</span>
                    <span className="break-words font-bb-ui font-normal text-bb-chart-white">
                      {!adjust
                        ? sg.words.map((w) => w.text).join(" ") || " "
                        : sg.words.length
                          ? sg.words.map((w, wi) => (
                              <button
                                key={w.word}
                                type="button"
                                data-sheet-word={`${w.line}.${w.word}`}
                                onClick={() =>
                                  fix?.selected && fix.selected.row === at && fix.selected.pass === p ? fix.place(w.line, w.word) : adjust.pick(w.line)
                                }
                                className={`min-h-11 rounded-bb-control px-[0.1em] text-left underline decoration-bb-chart-white/30 decoration-[0.04em] underline-offset-[0.2em] ${wi ? "ml-[0.25em]" : ""}`}
                              >
                                {w.text}
                              </button>
                            ))
                          : " "}
                    </span>
                  </span>
                ))}
              </div>
            ),
          ),
        );
      }),
    );
  }
  return out;
}

/** One line in "Adjust lyrics": drag it onto a bar row (touch or mouse), or tap to pick it for
 *  the ▲ ▼ buttons. Its presses never reach the page's swipe or press-and-hold. */
function AdjustLine({ p, adjust }: { p: Placed; adjust: NonNullable<ChartLyrics["adjust"]> }) {
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; over: HTMLElement | null } | null>(null);
  const [shift, setShift] = useState<{ x: number; y: number } | null>(null);
  const picked = adjust.selected === p.line;
  const rowAt = (el: HTMLElement, x: number, y: number) => {
    const root = el.closest("[data-lyrics-chart]");
    for (const row of root?.querySelectorAll<HTMLElement>("[data-lyric-row]") ?? []) {
      const b = row.getBoundingClientRect();
      if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return row;
    }
    return null;
  };
  const end = () => {
    drag.current?.over?.removeAttribute("data-drop");
    drag.current = null;
    setShift(null);
  };
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={`Lyric line ${p.line + 1}${picked ? ", picked" : ""}`}
      className={`relative flex min-h-11 w-full touch-none select-none items-center gap-2 border px-2 py-1 text-left text-bb-chart-white ${
        picked ? "border-bb-downbeat-amber bg-bb-downbeat-amber/15" : "border-bb-rule-gray bg-bb-case-charcoal"
      } ${shift ? "z-30" : ""}`}
      style={shift ? { transform: `translate(${shift.x}px, ${shift.y}px)` } : undefined}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button !== 0) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // pointer already gone
        }
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, over: null };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        e.stopPropagation();
        const x = e.clientX - d.x;
        const y = e.clientY - d.y;
        if (!d.moved && Math.hypot(x, y) < 8) return;
        d.moved = true;
        setShift({ x, y });
        const over = rowAt(e.currentTarget, e.clientX, e.clientY);
        if (over !== d.over) {
          d.over?.removeAttribute("data-drop");
          over?.setAttribute("data-drop", "1");
          d.over = over;
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        const d = drag.current;
        const key = d?.over?.dataset.lyricRow;
        const moved = !!d?.moved;
        end();
        if (!d) return;
        if (!moved) adjust.pick(p.line);
        else if (key) adjust.drop(p.line, key);
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        end();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.detail === 0) adjust.pick(p.line); // keyboard (Enter / Space)
      }}
    >
      <span aria-hidden className="text-bb-cue-gray">
        ⠿
      </span>
      <span className="min-w-0 break-words">{p.text}</span>
    </button>
  );
}
