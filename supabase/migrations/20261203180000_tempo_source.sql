-- Tempo source (2026-12-03). GetSongBPM.com was down, so the tempo script falls back to Deezer's
-- free API (lib/tempo/lookup.ts). Each result now records where the tempo came from, the revision
-- note names it, and the admin list shows it. Still numbers only: no lyric text.

alter table public.tempo_checks add column source text check (source in ('getsongbpm', 'deezer'));

drop function public.tempo_set(uuid, text, int, uuid, int, real, bigint);
create function public.tempo_set(p_song uuid, p_chart text, p_bpm int, p_run uuid, p_found int, p_score real, p_lrclib bigint, p_source text)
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
  if p_source is null or p_source not in ('getsongbpm', 'deezer') then raise exception 'Unknown tempo source'; end if;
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
  values (p_song, p_chart, null, 'import',
    'Tempo added from ' || case p_source when 'deezer' then 'Deezer' else 'GetSongBPM.com' end || ' (BPM only)')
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

  insert into public.tempo_checks (song_id, status, chart_bpm, found_bpm, score, lrclib_id, run_id, added_revision_id, previous_revision_id, source, checked_at)
  values (p_song, 'added', s.bpm, p_found, p_score, p_lrclib, p_run, rev, s.current_revision_id, p_source, now())
  on conflict (song_id) do update set
    status = 'added', chart_bpm = excluded.chart_bpm, found_bpm = excluded.found_bpm, score = excluded.score,
    lrclib_id = excluded.lrclib_id, run_id = excluded.run_id, added_revision_id = excluded.added_revision_id,
    previous_revision_id = excluded.previous_revision_id, source = excluded.source, undone_at = null, checked_at = now();
  return rev;
end $$;
revoke all on function public.tempo_set(uuid, text, int, uuid, int, real, bigint, text) from public, anon, authenticated;

drop function public.tempo_note(uuid, text, int, int, real, bigint, uuid);
create function public.tempo_note(p_song uuid, p_status text, p_chart_bpm int, p_found int, p_score real, p_lrclib bigint, p_run uuid, p_source text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'Only the tempo script can do this' using errcode = '42501';
  end if;
  if p_status = 'added' then raise exception 'Use tempo_set to add a tempo'; end if;
  if p_source is not null and p_source not in ('getsongbpm', 'deezer') then raise exception 'Unknown tempo source'; end if;
  insert into public.tempo_checks (song_id, status, chart_bpm, found_bpm, score, lrclib_id, run_id, source, checked_at)
  values (p_song, p_status, p_chart_bpm, p_found, p_score, p_lrclib, p_run, p_source, now())
  on conflict (song_id) do update set
    status = excluded.status, chart_bpm = excluded.chart_bpm, found_bpm = excluded.found_bpm, score = excluded.score,
    lrclib_id = excluded.lrclib_id, run_id = excluded.run_id, source = excluded.source, added_revision_id = null,
    previous_revision_id = null, undone_at = null, checked_at = now();
end $$;
revoke all on function public.tempo_note(uuid, text, int, int, real, bigint, uuid, text) from public, anon, authenticated;

drop function public.tempo_to_fix();
create function public.tempo_to_fix()
returns table (slug text, title text, artist text, status text, chart_bpm int, found_bpm int, source text, checked_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.slug, s.title, s.artist, t.status, t.chart_bpm, t.found_bpm, t.source, t.checked_at
  from public.tempo_checks t join public.songs s on s.id = t.song_id
  where public.is_admin() and t.status in ('no_fit', 'skipped') and s.status = 'published'
  order by s.title
$$;
revoke all on function public.tempo_to_fix() from public, anon;
grant execute on function public.tempo_to_fix() to authenticated;
