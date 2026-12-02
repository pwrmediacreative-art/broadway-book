-- Lyrics views: the player's Default view in Settings (Chart / Lyrics / Both), kept on the
-- account so it follows them to another phone. Owner-only like the rest of user_prefs
-- (20261118140000_user_prefs.sql). Null = never picked: the app opens in Both.
alter table public.user_prefs add column chart_view text
  check (chart_view in ('chart', 'lyrics', 'both'));
grant update (chart_view) on public.user_prefs to authenticated;
