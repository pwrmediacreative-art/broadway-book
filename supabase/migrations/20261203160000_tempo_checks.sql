-- Tempo lookup (2026-12-03). Chords line up over lyrics only when a chart's BPM fits the
-- recording's lyric timing (lib/lyrics/fit.ts). scripts/tempo.ts looks up missing BPMs from
-- GetSongBPM.com (free; credit link in the site footer), checks each against the lyric timing,
-- and writes the ones that fit into the chart's {bpm:} line. No lyric text is stored here:
-- only numbers and a status.
--
-- * tempo_checks: one row per song, the latest result. Admins only (read); written only by the
--   service-role functions below.
--     status  fits         the chart's own BPM fits the lyric timing
--             added        a looked-up BPM fit and was written into the chart
--             no_fit       neither the chart's BPM nor a looked-up one fits (admin list)
--             not_found    no BPM on the chart and GetSongBPM doesn't know the song
--             no_timing    no timed lyrics to check against (nothing to do)
--             skipped      the chart can't be changed safely by a script (admin list)
-- * tempo_set(): writes a BPM-only change as a new revision. It refuses any other change, and a
--   Verified chart stays Verified (owner's decision: the numbers and layout are untouched).
-- * tempo_note(): records a result that changes no chart.
-- * tempo_undo(): takes a run's BPMs back out again, for songs nobody changed since.
-- * tempo_to_fix(): the admin list (no_fit and skipped), with the suggested tempo.

create table public.tempo_checks (
  song_id uuid primary key references public.songs (id) on delete cascade,
  status text not null check (status in ('fits', 'added', 'no_fit', 'not_found', 'no_timing', 'skipped')),
  chart_bpm int check (chart_bpm between 20 and 400),
  found_bpm int check (found_bpm between 20 and 400),
  score real check (score between 0 and 1),
  lrclib_id bigint,
  run_id uuid,
  added_revision_id uuid references public.revisions (id) on delete set null,
  previous_revision_id uuid references public.revisions (id) on delete set null,
  undone_at timestamptz,
  checked_at timestamptz not null default now()
);
create index tempo_checks_run on public.tempo_checks (run_id);
create index tempo_checks_status on public.tempo_checks (status);
alter table public.tempo_checks enable row level security;
create policy "tempo_checks: admins read" on public.tempo_checks for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.tempo_checks from anon, authenticated;

-- Chart text with its {bpm:} tags taken out and spacing evened, to prove a change touched only
-- the tempo.
create or replace function public._bpm_free(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(t, '\{bpm:[^}]*\}', '', 'g'), '[ \t]+', ' ', 'g'), ' ?\n ?', E'\n', 'g'))
$$;

create or replace function public.tempo_set(p_song uuid, p_chart text, p_bpm int, p_run uuid, p_found int, p_score real, p_lrclib bigint)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  s public.songs%rowtype;
  cur text;
  rev uuid;
  still boolean;
begin
  if coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'Only the tempo script can do this' using errcode = '42501';
  end if;
  select * into s from public.songs where id = p_song for update;
  if not found or s.status <> 'published' then raise exception 'Not a published song'; end if;
  select chart_text into cur from public.revisions where id = s.current_revision_id;
  if cur is null then raise exception 'No live chart'; end if;
  if p_bpm is null or p_bpm not between 20 and 400 then raise exception 'Bad BPM'; end if;
  if public.chart_tag(public.chart_header(p_chart), 'bpm') is distinct from p_bpm::text then
    raise exception 'The new chart must carry {bpm: %}', p_bpm;
  end if;
  if public._bpm_free(p_chart) <> public._bpm_free(cur) then
    raise exception 'Only the tempo may change';
  end if;

  insert into public.revisions (song_id, chart_text, author_id, source, note)
  values (p_song, p_chart, null, 'import', 'Tempo added from GetSongBPM.com (BPM only)')
  returning id into rev;

  still := s.verified_at is not null and s.verified_revision_id = s.current_revision_id;
  -- Moving verified_revision_id along with the live revision keeps Verified (the trigger only
  -- clears it when the live revision changes and the verified one doesn't).
  update public.songs set
    current_revision_id = rev,
    bpm = p_bpm,
    verified_revision_id = case when still then rev else verified_revision_id end,
    updated_at = now()
  where id = p_song;
  if still then
    insert into public.verification_log (song_id, revision_id, status, by_id, reason)
    values (p_song, rev, 'verified', null, 'Still verified: only the tempo (BPM) was added');
  end if;

  insert into public.tempo_checks (song_id, status, chart_bpm, found_bpm, score, lrclib_id, run_id, added_revision_id, previous_revision_id, checked_at)
  values (p_song, 'added', s.bpm, p_found, p_score, p_lrclib, p_run, rev, s.current_revision_id, now())
  on conflict (song_id) do update set
    status = 'added', chart_bpm = excluded.chart_bpm, found_bpm = excluded.found_bpm, score = excluded.score,
    lrclib_id = excluded.lrclib_id, run_id = excluded.run_id, added_revision_id = excluded.added_revision_id,
    previous_revision_id = excluded.previous_revision_id, undone_at = null, checked_at = now();
  return rev;
end $$;
revoke all on function public.tempo_set(uuid, text, int, uuid, int, real, bigint) from public, anon, authenticated;

create or replace function public.tempo_note(p_song uuid, p_status text, p_chart_bpm int, p_found int, p_score real, p_lrclib bigint, p_run uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'Only the tempo script can do this' using errcode = '42501';
  end if;
  if p_status = 'added' then raise exception 'Use tempo_set to add a tempo'; end if;
  insert into public.tempo_checks (song_id, status, chart_bpm, found_bpm, score, lrclib_id, run_id, checked_at)
  values (p_song, p_status, p_chart_bpm, p_found, p_score, p_lrclib, p_run, now())
  on conflict (song_id) do update set
    status = excluded.status, chart_bpm = excluded.chart_bpm, found_bpm = excluded.found_bpm, score = excluded.score,
    lrclib_id = excluded.lrclib_id, run_id = excluded.run_id, added_revision_id = null, previous_revision_id = null,
    undone_at = null, checked_at = now();
end $$;
revoke all on function public.tempo_note(uuid, text, int, int, real, bigint, uuid) from public, anon, authenticated;

-- Undo a run's added tempos (dry run by default). Only songs still on the revision the run wrote
-- go back; the old text comes back as a new revision (revisions are never edited or deleted).
create or replace function public.tempo_undo(p_run uuid, p_dry_run boolean default true)
returns table (song_id uuid, undone boolean)
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  old_text text;
  rev uuid;
  still boolean;
begin
  if coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'Only the tempo script can do this' using errcode = '42501';
  end if;
  for r in
    select t.song_id as sid, t.added_revision_id, t.previous_revision_id, t.chart_bpm,
           s.current_revision_id, s.verified_at, s.verified_revision_id
    from public.tempo_checks t join public.songs s on s.id = t.song_id
    where t.run_id = p_run and t.status = 'added' and t.undone_at is null
  loop
    if r.current_revision_id is distinct from r.added_revision_id or r.previous_revision_id is null then
      song_id := r.sid; undone := false; return next; continue;
    end if;
    if not p_dry_run then
      select chart_text into old_text from public.revisions where id = r.previous_revision_id;
      insert into public.revisions (song_id, chart_text, author_id, source, note)
      values (r.sid, old_text, null, 'import', 'Tempo taken out again (undo)')
      returning id into rev;
      still := r.verified_at is not null and r.verified_revision_id = r.current_revision_id;
      update public.songs set
        current_revision_id = rev,
        bpm = r.chart_bpm,
        verified_revision_id = case when still then rev else verified_revision_id end,
        updated_at = now()
      where id = r.sid;
      update public.tempo_checks t set undone_at = now() where t.song_id = r.sid;
    end if;
    song_id := r.sid; undone := true; return next;
  end loop;
end $$;
revoke all on function public.tempo_undo(uuid, boolean) from public, anon, authenticated;

-- Admin list: charts whose tempo needs a person.
create or replace function public.tempo_to_fix()
returns table (slug text, title text, artist text, status text, chart_bpm int, found_bpm int, checked_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.slug, s.title, s.artist, t.status, t.chart_bpm, t.found_bpm, t.checked_at
  from public.tempo_checks t join public.songs s on s.id = t.song_id
  where public.is_admin() and t.status in ('no_fit', 'skipped') and s.status = 'published'
  order by s.title
$$;
revoke all on function public.tempo_to_fix() from public, anon;
grant execute on function public.tempo_to_fix() to authenticated;
