"use client";

import Link from "next/link";
import AddToSetlist from "@/app/setlists/AddToSetlist";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminPdfLink from "./AdminPdfLink";
import Chart from "./Chart";
import { BpmToggle, DisplayControls, KeyInfo } from "./controls";
import { FONTS, useChartState, useGesture, useSongKeys, useSongNav, type Neighbors } from "./hooks";
import { recordRecent } from "@/lib/search/recent";
import { usePickedChart } from "@/lib/personal/versions";
import { checkedDate } from "@/lib/review/queue";
import { useGo, useLocalNav } from "@/lib/offline/nav";
import { OpenBadge, PersonalBar, SongActions, useOpenCount } from "./Community";
import Rename from "./Rename";
import { HoldSheet, MoveFlagsBanner, MyFlags, useHold, useHoldMarks, withHold, type Spot } from "./Hold";
import { ConfirmButton, useConfirm } from "./Confirm";
import { confirmedLine } from "@/lib/confirm";
import ReadChoice from "@/app/ReadChoice";
import { AdjustBar, LyricsControls, LyricsPanel, useLyrics } from "./Lyrics";
import PaperHead from "./PaperHead";
import StageView from "./StageView";
import { pageFull, PREF, usePref } from "@/lib/prefs";

export interface SongProps {
  slug: string;
  songId: string;
  title: string;
  artist: string | null;
  isExample: boolean;
  unverified?: boolean;
  /** When an admin checked this exact chart against the original (null: not verified). */
  verifiedAt?: string | null;
  chartText: string;
  neighbors: Neighbors;
  /** "Version by Pat": another player's version of a song that is already in the library. */
  versionLine?: string | null;
  /** The live revision (base for "Just for me" / "Suggest for everyone" from the Full song pop-up). */
  revisionId?: string | null;
}

const NO_NEIGHBORS = { prev: null, next: null };

export function enterFullscreen() {
  try {
    document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
  } catch {
    // not supported (iPhone Safari): stage mode still works
  }
}

export function UnverifiedBadge({ className = "" }: { className?: string }) {
  return (
    <span
      data-unverified-badge
      className={`bb-chip bb-chip-muted ${className}`}
    >
      Unverified
    </span>
  );
}

/** Small calm "Verified" mark. Tap it to see when the chart was checked. */
function VerifiedBadge({ at }: { at?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="ml-2 inline-flex min-h-11 items-center align-middle"
        data-verified-badge
      >
        <span className="text-bb-label text-bb-chart-white">✓ Verified</span>
      </button>
      {open && (
        <span role="status" className="block text-base text-bb-cue-gray">
          Checked against the original{at ? ` on ${checkedDate(at)}` : ""}.
        </span>
      )}
    </>
  );
}

export default function SongView({ slug, songId, title, artist, isExample, unverified, verifiedAt, chartText, neighbors, versionLine, revisionId = null }: SongProps) {
  // The signed-in player's own version replaces the public chart (they can flip back).
  const pick = usePickedChart(slug, chartText);
  const openCount = useOpenCount(songId);
  const showUnverified = !isExample && !!unverified;
  const confirm = useConfirm(songId, showUnverified);
  const confirmed = showUnverified ? confirmedLine(confirm.state?.count) : null;
  const s = useChartState(slug, pick.text);
  const nav = useSongNav(slug, neighbors);
  const layoutPref = usePref(PREF.layout);
  const [pop, setPop] = useState(false); // the Full song pop-up over this page
  useEffect(() => recordRecent(slug), [slug]);
  // From "My notes": /songs/x#at=section.bar.beat scrolls to that spot and lights it briefly.
  // Re-runs when the chart changes (e.g. the player's own version loads in), then clears the
  // hash so later key or display changes don't scroll back.
  const view = s.view;
  useEffect(() => {
    if (!view) return;
    const go = () => {
      const m = /^#at=(\d+\.\d+\.\d+)$/.exec(window.location.hash);
      const el = m && document.querySelector<HTMLElement>(`[data-beat="${m[1]}"]`);
      if (!el) return;
      el.scrollIntoView({ block: "center" });
      el.classList.add("bb-flash");
      history.replaceState(history.state, "", window.location.pathname + window.location.search);
      window.setTimeout(() => el.classList.remove("bb-flash"), 2500);
    };
    const t = window.setTimeout(go, 60);
    window.addEventListener("hashchange", go);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("hashchange", go);
    };
  }, [view]);
  const router = useRouter();
  const goTo = useGo();
  const local = useLocalNav(); // saved-chart page: songs change in place, nothing to warm up
  const [spot, setSpot] = useState<Spot | null>(null);
  const go = (d: -1 | 1) => {
    setSpot(null);
    const t = d > 0 ? nav.next : nav.prev;
    if (t) goTo(`/songs/${t.slug}`);
  };
  // Words (Chart · Lyrics · Both), Adjust lyrics, desktop panel. Full song (a paper chart,
  // sections in columns) is numbers only, offered only while the song shows Chart.
  const lyr = useLyrics(slug, s.view);
  const whole = !lyr.on && pageFull(layoutPref);
  useSongKeys(go, (e) => {
    if (pop) return true; // the Full song pop-up handles its own keys
    if (lyr.edit.active) {
      if (e.key === "Escape") lyr.edit.cancel();
      return true; // no song changes while moving lyric lines
    }
    if (e.key !== "Escape" || !spot) return false;
    setSpot(null);
    return true;
  });
  // Press and hold a chord: flag it or suggest an edit. A hold never counts as a swipe.
  const hold = useHold(s.view, s.chords, setSpot);
  const marks = useHoldMarks(slug, s.view, spot);
  const gesture = withHold(useGesture({ onSwipe: (d) => !hold.held() && !lyr.edit.active && go(d) }), hold.handlers);
  useEffect(() => {
    if (nav.next && !local) router.prefetch(`/songs/${nav.next.slug}`);
  }, [nav.next, router, local]);

  if (!s.view) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-4">
        <h1 className="mb-3 text-3xl font-bold">{title}</h1>
        <div className="border border-bb-stop-red p-4">
          <p className="font-semibold">This chart has a format error.</p>
          <p className="text-bb-cue-gray">{s.error}</p>
          <pre className="mt-3 whitespace-pre-wrap font-bb-data text-lg">{pick.text}</pre>
        </div>
        <PersonalBar slug={slug} songId={songId} pick={pick} publicText={chartText} />
        <SongActions slug={slug} songId={songId} pick={pick} />
      </main>
    );
  }
  const { meta } = s.view;

  return (
    // Desktop (lg): chart on the left, song info, flags and actions in a side panel. The
    // wrappers are `contents` below lg, so the phone layout and order are unchanged.
    <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-2 lg:grid lg:max-w-7xl lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_auto_1fr_auto] lg:gap-x-10 lg:px-8">
      <ReadChoice />
      <LyricsPanel lyr={lyr} />
      <div className="mb-1 flex items-center justify-between gap-2 lg:col-span-2">
        <Link href="/" className="inline-flex h-12 items-center text-lg text-bb-cue-gray active:text-bb-chart-white">
          ← All songs
        </Link>
        <div className="flex items-center gap-2">
        <AddToSetlist slug={slug} title={title} variant="button" />
        <Link
          href={`/songs/${slug}/stage`}
          onClick={enterFullscreen}
          className="bb-btn bb-btn-primary h-12 gap-2 px-5 text-lg"
        >
          Stage ▸
        </Link>
        </div>
      </div>
      <div className="contents lg:col-start-2 lg:row-start-2 lg:block lg:pt-2">
      <header className="mb-1">
        <h1 className="text-3xl font-bold leading-tight">{title}</h1>
        <p className="text-lg text-bb-cue-gray">
          {artist}
          {isExample && (
            <span className="bb-chip ml-2">
              Example
            </span>
          )}
          {/* Examples sit outside verification: they only carry the Example badge. */}
          {!isExample && (unverified ? <UnverifiedBadge className="ml-2" /> : <VerifiedBadge at={verifiedAt} />)}
          <OpenBadge slug={slug} count={openCount} />
        </p>
        {versionLine && <p className="text-base text-bb-cue-gray">{versionLine}</p>}
        {confirmed && (
          <p className="mt-1 text-base text-bb-chart-white" data-confirmed-line>
            ✓ {confirmed}
          </p>
        )}
      </header>
      <PersonalBar slug={slug} songId={songId} pick={pick} publicText={chartText} />
      <MoveFlagsBanner slug={slug} />

      <KeyInfo s={s}>
        <BpmToggle s={s} className="-mx-2" />
        {meta.time && <span>{meta.time}</span>}
        {meta.feel && <span>{meta.feel}</span>}
      </KeyInfo>
      </div>

      <div className="contents lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:block">

      <div className="sticky top-0 z-10 -mx-4 mb-4 flex flex-wrap items-center gap-2 border-b border-bb-rule-gray bg-bb-house-black px-4 py-2">
        <DisplayControls s={s} layout={lyr.on ? false : undefined} />
      </div>

      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <LyricsControls lyr={lyr} page />
        {!lyr.on && (
        <button
          type="button"
          onClick={() => {
            enterFullscreen();
            setPop(true);
          }}
          className="bb-btn bb-btn-secondary ml-auto h-12 gap-2 px-4 text-lg"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Full song
        </button>
        )}
      </div>
      <div {...gesture} className="touch-pan-y">
        {whole && <PaperHead view={s.view} title={title} artist={artist} fontFamily={FONTS[s.font].css} className="mb-4" />}
        <Chart
          view={s.view}
          chords={s.chords}
          fontFamily={FONTS[s.font].css}
          fontWeight={FONTS[s.font].weight}
          style={{ fontSize: whole ? "clamp(1.5rem, 5vw, 1.75rem)" : "clamp(1.6rem, 7vw, 2.4rem)" }}
          hold={marks}
          columns={whole ? {} : undefined}
          paper={whole}
          lyrics={lyr.chart}
        />
      </div>
      {lyr.edit.active && <div className="h-36" aria-hidden />}
      <AdjustBar lyr={lyr} />
      </div>
      {spot && (
        <HoldSheet
          slug={slug}
          spot={spot}
          onMine={pick.usingMine}
          onClose={() => setSpot(null)}
          onSwipe={(d) => go(d)}
        />
      )}
      <div className="contents lg:col-start-2 lg:row-start-3 lg:block lg:self-start">
      <MyFlags slug={slug} view={s.view} />

      {showUnverified && <ConfirmButton slug={slug} songId={songId} c={confirm} />}
      <SongActions slug={slug} songId={songId} pick={pick} />
      <div className="mt-3">
        <Rename slug={slug} songId={songId} title={title} artist={artist} />
      </div>
      </div>

      <div className="contents lg:col-start-1 lg:row-start-4 lg:block">

      <nav className="mt-10 grid grid-cols-2 gap-3" aria-label="Other songs">
        {nav.prev ? (
          <Link href={`/songs/${nav.prev.slug}`} className="flex min-h-14 flex-col justify-center border border-bb-rule-gray bg-bb-case-charcoal px-4 py-2 active:bg-bb-rule-gray">
            <span className="text-sm text-bb-cue-gray">‹ Previous</span>
            <span className="truncate text-lg font-semibold">{nav.prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {nav.next && (
          <Link
            href={`/songs/${nav.next.slug}`}
            className="flex min-h-14 flex-col justify-center border border-bb-rule-gray bg-bb-case-charcoal px-4 py-2 text-right active:bg-bb-rule-gray"
          >
            <span className="text-sm text-bb-cue-gray">Next ›</span>
            <span className="truncate text-lg font-semibold">{nav.next.title}</span>
          </Link>
        )}
      </nav>
      <p className="mt-3 text-center text-sm text-bb-cue-gray">Swipe, ← → or a page-turner pedal also changes song.</p>
      <AdminPdfLink />
      </div>
      {pop && (
        <StageView
          popup={{ onClose: () => setPop(false) }}
          slug={slug}
          title={title}
          artist={artist}
          chartText={chartText}
          neighbors={NO_NEIGHBORS}
          // A suggestion needs the live revision it changes (the saved offline copy has none).
          edit={revisionId ? { kind: "library", songId, revisionId } : undefined}
        />
      )}
    </main>
  );
}
