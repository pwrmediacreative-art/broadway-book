-- Shared lyric placements (lyrics views, part 2). NO LYRIC TEXT IS EVER STORED HERE: only line,
-- word, row and bar numbers, as in 20261119130000_lyrics_per_song.sql.
--
-- * lyrics_song_prefs.word_bars: where the player put words in "Both" (each word under a bar of
--   its row). A flat integer array, 3 numbers per placed word: [line, word, bar]
--     line  0..499  the line's number in the lyrics record
--     word  0..199  the word's number in that line (split on spaces)
--     bar   0..63   the bar of the line's row the word sits under (0 = first)
--   Integers only, (line, word) in increasing order, each once.
-- * lyrics_save_mine() / lyrics_mine() carry it (the old 5-argument call still works: the new
--   argument defaults to none).
-- * lyrics_shared(slug, lrclib_id): everyone's default for one song and lyrics record, worked out
--   here so nobody can read another player's numbers. A line's row, or a word's bar, becomes the
--   default when signed-in players' placements for it reach 3 votes; an admin's placement counts
--   as 3 (applies at once). Where two choices both reach 3, the one with more votes wins, then
--   the most recently placed. Placements made against another lyrics record don't count (a new
--   record starts over). Only the agreed numbers come back, never who placed what.

create or replace function public._lyrics_word_bars_ok(p integer[]) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null
     and coalesce(array_ndims(p), 1) = 1
     and coalesce(array_lower(p, 1), 1) = 1
     and coalesce(cardinality(p), 0) <= 3000
     and coalesce(cardinality(p), 0) % 3 = 0
     and not exists (
       select 1 from generate_series(1, coalesce(cardinality(p), 0), 3) as g(i)
       where p[g.i] is null or p[g.i] not between 0 and 499
          or p[g.i + 1] is null or p[g.i + 1] not between 0 and 199
          or p[g.i + 2] is null or p[g.i + 2] not between 0 and 63
     )
     -- each (line, word) at most once, in order
     and not exists (
       select 1 from generate_series(4, coalesce(cardinality(p), 0), 3) as g(i)
       where (p[g.i], p[g.i + 1]) <= (p[g.i - 3], p[g.i - 2])
     )
$$;

alter table public.lyrics_song_prefs
  add column word_bars integer[] not null default '{}' check (public._lyrics_word_bars_ok(word_bars));

drop function public.lyrics_mine(text);
create function public.lyrics_mine(p_slug text)
returns table (song_id uuid, shown boolean, placements integer[], word_bars integer[], lrclib_id bigint, changed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, p.shown, p.placements, p.word_bars, p.lrclib_id, p.changed_at
  from public.songs s
  left join public.lyrics_song_prefs p on p.song_id = s.id and p.user_id = (select auth.uid())
  where s.slug = p_slug and s.status = 'published'
    and (select auth.uid()) is not null and public.lyrics_allowed()
$$;
revoke all on function public.lyrics_mine(text) from public, anon;
grant execute on function public.lyrics_mine(text) to authenticated;

drop function public.lyrics_save_mine(uuid, boolean, integer[], bigint, timestamptz);
create function public.lyrics_save_mine(
  p_song uuid, p_shown boolean, p_placements integer[], p_lrclib_id bigint, p_at timestamptz,
  p_word_bars integer[] default '{}'
) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_at timestamptz := least(coalesce(p_at, now()), now() + interval '5 minutes');
  v_p integer[] := coalesce(p_placements, '{}');
  v_w integer[] := coalesce(p_word_bars, '{}');
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not public.lyrics_allowed() then raise exception 'Lyrics are off' using errcode = '42501'; end if;
  if not exists (select 1 from public.songs where id = p_song and status = 'published') then
    raise exception 'No such song';
  end if;
  if not public._lyrics_placements_ok(v_p) then raise exception 'Placements must be line/row numbers'; end if;
  if not public._lyrics_word_bars_ok(v_w) then raise exception 'Word placements must be line/word/bar numbers'; end if;
  if p_lrclib_id is not null and p_lrclib_id <= 0 then raise exception 'Bad lyrics record'; end if;
  insert into public.lyrics_song_prefs (user_id, song_id, shown, placements, word_bars, lrclib_id, changed_at, updated_at)
  values (auth.uid(), p_song, coalesce(p_shown, false), v_p, v_w, p_lrclib_id, v_at, now())
  on conflict (user_id, song_id) do update
    set shown = excluded.shown, placements = excluded.placements, word_bars = excluded.word_bars,
        lrclib_id = excluded.lrclib_id, changed_at = excluded.changed_at, updated_at = now();
  return v_at;
end $$;
revoke all on function public.lyrics_save_mine(uuid, boolean, integer[], bigint, timestamptz, integer[]) from public, anon;
grant execute on function public.lyrics_save_mine(uuid, boolean, integer[], bigint, timestamptz, integer[]) to authenticated;

create or replace function public.lyrics_shared(p_slug text, p_lrclib_id bigint)
returns table (placements integer[], word_bars integer[])
language sql stable security definer set search_path = '' as $$
  with song as (
    select s.id from public.songs s
    where s.slug = p_slug and s.status = 'published' and public.lyrics_allowed()
      and p_lrclib_id is not null
      and (public.is_admin() or not exists (select 1 from public.lyrics_hidden h where h.song_id = s.id))
  ),
  votes as (
    select p.placements, p.word_bars, p.changed_at,
           case when pr.role = 'admin' then 3 else 1 end as weight
    from public.lyrics_song_prefs p
    join song on song.id = p.song_id
    join public.profiles pr on pr.id = p.user_id
    where p.lrclib_id = p_lrclib_id
  ),
  line_votes as (
    select v.placements[g.i] as line, v.placements[g.i + 1] as h, v.placements[g.i + 2] as n,
           v.placements[g.i + 3] as r, sum(v.weight) as w, max(v.changed_at) as at
    from votes v, generate_series(1, coalesce(cardinality(v.placements), 0), 4) as g(i)
    group by 1, 2, 3, 4
  ),
  line_pick as (
    select distinct on (line) line, h, n, r
    from line_votes where w >= 3
    order by line, w desc, at desc
  ),
  word_votes as (
    select v.word_bars[g.i] as line, v.word_bars[g.i + 1] as word, v.word_bars[g.i + 2] as bar,
           sum(v.weight) as w, max(v.changed_at) as at
    from votes v, generate_series(1, coalesce(cardinality(v.word_bars), 0), 3) as g(i)
    group by 1, 2, 3
  ),
  word_pick as (
    select distinct on (line, word) line, word, bar
    from word_votes where w >= 3
    order by line, word, w desc, at desc
  )
  select
    coalesce((select array_agg(o.x order by l.line, o.k) from line_pick l,
              lateral (values (1, l.line), (2, l.h), (3, l.n), (4, l.r)) as o(k, x)), '{}'),
    coalesce((select array_agg(o.x order by wp.line, wp.word, o.k) from word_pick wp,
              lateral (values (1, wp.line), (2, wp.word), (3, wp.bar)) as o(k, x)), '{}')
  from song
$$;
revoke all on function public.lyrics_shared(text, bigint) from public;
grant execute on function public.lyrics_shared(text, bigint) to anon, authenticated;
