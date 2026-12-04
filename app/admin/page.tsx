import { Suspense } from "react";
import UploadAccess from "./UploadAccess";
import LyricsAccess from "./LyricsAccess";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, sessionClient, syncPro, syncRole } from "@/lib/supabase/session";

export const metadata = { title: "Admin · Broadway Book", robots: { index: false } };

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-2">
      <Suspense fallback={<p className="text-lg text-bb-cue-gray">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

interface Stats {
  songs: number;
  published: number;
  open_proposals: number;
  open_reports: number;
  imports: number;
  people: number;
  needs_review?: number;
  flagged?: number;
}

const SECTIONS = [
  { title: "Review charts", path: "/admin/review", text: "Check imported charts against their PDFs, publish them, and handle player flags.", ready: true },
  { title: "Import", path: "/admin/import", text: "Read Dropbox PDFs into charts and review the AI's work.", ready: true },
  { title: "Suggestions", path: "/community", text: "Open suggestions. Admins can approve now or close from each one.", ready: true },
  { title: "Community", path: "/admin/community", text: "Vote rules, reports and blocked players.", ready: true },
  { title: "Upload", path: "/upload", text: "Turn a Moises chord chart (.musicxml), with optional audio, into a private draft chart.", ready: true },
];

async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  await syncRole(user.id, user.email, user.role);
  await syncPro(user.id, user.email);

  // The database decides: admin_dashboard() raises for anyone who isn't an admin.
  const db = await sessionClient();
  const { data, error } = await db.rpc("admin_dashboard");
  if (error || !data) notFound();
  const s = data as Stats;
  const { data: access } = await db.from("settings").select("value").eq("key", "audio_upload_access").maybeSingle();
  const uploadAccess = (access?.value === 0 || access?.value === 2 ? access.value : 1) as 0 | 1 | 2;
  const { data: lyr } = await db.from("settings").select("value").eq("key", "lyrics_audience").maybeSingle();
  const { data: toReview } = await db.rpc("renames_to_review");
  const playerRenames = (Array.isArray(toReview) ? toReview : []) as { song_id: string; slug: string; old_title: string; old_artist: string | null; new_title: string; new_artist: string | null; by: string; at: string }[];
  // Charts whose tempo needs a person (scripts/tempo.ts fills this; null before the first run).
  const { data: tempoRows } = await db.rpc("tempo_to_fix");
  const tempoFix = (Array.isArray(tempoRows) ? tempoRows : null) as
    | { slug: string; title: string; artist: string | null; status: "no_fit" | "skipped"; chart_bpm: number | null; found_bpm: number | null; source: "getsongbpm" | "deezer" | null }[]
    | null;
  const lyricsAudience = ([0, 1, 2, 3].includes(lyr?.value as number) ? lyr!.value : 0) as 0 | 1 | 2 | 3;

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
      <p className="mb-6 mt-1 text-lg text-bb-cue-gray">Signed in as {user.display_name ?? user.email}</p>

      <dl className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Songs", s.songs],
          ["Published", s.published],
          ["Open proposals", s.open_proposals],
          ["Open reports", s.open_reports ?? 0],
          ["To review", s.needs_review ?? 0],
          ["Flagged songs", s.flagged ?? 0],
        ].map(([label, n]) => (
          <div key={label} className="bb-panel p-4">
            <dt className="text-sm text-bb-cue-gray">{label}</dt>
            <dd className="text-3xl font-bold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>

      <UploadAccess initial={uploadAccess} />
      <LyricsAccess initial={lyricsAudience} />
      <section className="bb-panel mb-8 flex flex-col gap-2 p-4" aria-label="Name changes by players">
        <h2 className="text-xl font-semibold">Library names changed by players</h2>
        {playerRenames.length === 0 ? (
          <p className="text-base text-bb-cue-gray">None. Players can only rename their own uploads now.</p>
        ) : (
          <ul className="divide-y divide-bb-rule-gray">
            {playerRenames.map((r) => (
              <li key={`${r.song_id}-${r.at}`} className="py-2 text-base">
                <Link href={`/songs/${r.slug}/history`} className="underline">
                  {r.old_title}
                  {r.old_artist ? ` — ${r.old_artist}` : ""} → {r.new_title}
                  {r.new_artist ? ` — ${r.new_artist}` : ""}
                </Link>{" "}
                <span className="text-bb-cue-gray">by {r.by}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {tempoFix && (
        <section className="bb-panel mb-8 flex flex-col gap-2 p-4" aria-label="Tempos to check">
          <h2 className="text-xl font-semibold">Tempos to check ({tempoFix.length})</h2>
          <p className="text-base text-bb-cue-gray">
            The chart&apos;s BPM doesn&apos;t match the recording&apos;s lyric timing, so Both shows the chart, then the
            lyrics below. Fix the {"{bpm:}"} line, or the roadmap, and chords line up again.
          </p>
          {tempoFix.length === 0 ? (
            <p className="text-base text-bb-cue-gray">None right now.</p>
          ) : (
            <details>
              <summary className="cursor-pointer py-2 text-base underline">Show the list</summary>
              <ul className="divide-y divide-bb-rule-gray">
                {tempoFix.map((r) => (
                  <li key={r.slug} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 text-base">
                    <Link href={`/songs/${r.slug}`} className="underline">
                      {r.title}
                      {r.artist ? ` — ${r.artist}` : ""}
                    </Link>
                    <span className="text-bb-cue-gray">
                      {r.status === "skipped"
                        ? `Fits at ${r.found_bpm ?? "?"}, add it by hand`
                        : `Chart ${r.chart_bpm ?? "none"}${r.found_bpm ? ` · ${r.source === "deezer" ? "Deezer" : "GetSongBPM"} ${r.found_bpm}` : ""}`}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <ul className="divide-y divide-bb-rule-gray border-y border-bb-rule-gray">
        {SECTIONS.map((sec) => (
          <li key={sec.path} className="py-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-semibold">{sec.title}</h2>
              {"ready" in sec ? (
                <Link href={sec.path} className="bb-btn bb-btn-secondary shrink-0">
                  Open →
                </Link>
              ) : (
                <span className="text-sm text-bb-cue-gray">Coming soon</span>
              )}
            </div>
            <p className="mt-1 text-lg text-bb-cue-gray">{sec.text}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
